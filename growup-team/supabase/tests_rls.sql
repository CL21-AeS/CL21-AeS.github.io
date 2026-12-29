-- ============================================================
-- Growup Team — controlli dei permessi (Fase 1)
-- Si lancia nell'SQL editor di Supabase dopo l'installazione.
-- Tutti i controlli stanno in un unico blocco che alla fine ANNULLA ogni dato di prova.
-- Se un controllo fallisce si ferma con "CONTROLLO FALLITO: ...".
-- Se arriva in fondo mostra "TUTTI I CONTROLLI SUPERATI".
--
-- Struttura di prova:     R (radice, admin)
--                        /         \
--                       A           C        A e C sono colleghi di pari livello
--                       |
--                       B
-- Ogni "telefono" è un utente anonimo di Supabase (u1 … u7).
-- ============================================================

create schema if not exists growup_test;
grant usage on schema growup_test to anon, authenticated;

-- diventare un telefono (uid) o un visitatore senza accesso (null)
create or replace function growup_test.come(uid uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  if uid is null then
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
  else
    perform set_config('request.jwt.claim.sub', uid::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
    execute 'set local role authenticated';
  end if;
end $$;

create or replace function growup_test.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'CONTROLLO FALLITO: %', msg; end if;
end $$;

create or replace function growup_test.deve_fallire(q text, msg text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    return;
  end;
  raise exception 'CONTROLLO FALLITO (doveva essere rifiutato): %', msg;
end $$;

-- righe toccate da un update/delete (0 = la RLS l'ha nascosto)
create or replace function growup_test.righe(q text) returns int language plpgsql as $$
declare n int;
begin
  execute q; get diagnostics n = row_count; return n;
end $$;

-- 041: un invito personale creato direttamente, per preparare le prove (le regole di crea_invito hanno i loro controlli)
create or replace function growup_test.invito(da uuid, nome text, codice text) returns text
language plpgsql security definer set search_path = public as $$
declare c text := public.nuova_chiave_segreta();
begin
  insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il)
  values (public.impronta(c), da, nome, codice, now() + interval '7 days');
  return c;
end $$;

grant execute on all functions in schema growup_test to anon, authenticated;

do $test$
declare
  u1 constant uuid := '00000000-0000-0000-0000-0000000000a1';  -- R, telefono di Stefano
  u2 constant uuid := '00000000-0000-0000-0000-0000000000a2';  -- A
  u3 constant uuid := '00000000-0000-0000-0000-0000000000a3';  -- B
  u4 constant uuid := '00000000-0000-0000-0000-0000000000a4';  -- C
  u5 constant uuid := '00000000-0000-0000-0000-0000000000a5';  -- A, secondo dispositivo
  u6 constant uuid := '00000000-0000-0000-0000-0000000000a6';  -- R, telefono di Alessia
  u7 constant uuid := '00000000-0000-0000-0000-0000000000a7';  -- telefono nuovo, poi D
  u8 constant uuid := '00000000-0000-0000-0000-0000000000a8';  -- E, aggiunta a mano, poi entra
  r uuid; a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; g uuid; h uuid; k uuid; x record; mese_prec date;
  pp uuid; pq uuid; att_prima int; att_nuovi int; ca uuid; cb uuid; oc uuid;
  k_r text; k_a text; k_a2 text; k_d text; k_e text;
begin
  begin  -- tutto quello che succede qui dentro viene annullato alla fine

  -- ---- Preparazione (come amministratore del database) ----
  insert into auth.users (id, aud, role)
  select ('00000000-0000-0000-0000-0000000000a' || i)::uuid, 'authenticated', 'authenticated'
  from generate_series(1, 8) i;

  insert into public.partners (nome, codice_invito, is_admin, stato)
  values ('Radice Test', 'RRRR22', true, 'gestito') returning id into r;
  k_r := public.nuova_chiave_per(r);
  perform growup_test.ok(length(k_r) = 32, 'chiave di 32 caratteri');
  perform growup_test.ok((select chiave_hash from public.partners where id = r) <> k_r, 'nel database c''è solo l''impronta');

  -- ---- Prima di entrare ----
  perform growup_test.come(null);
  perform growup_test.ok(to_regprocedure('public.sponsor_da_codice(text)') is null, '041: il link d''invito generico non esiste più');
  perform growup_test.ok(public.invito_aperto('RRRR22')->>'stato' = 'sconosciuto', '041: un vecchio codice d''invito non apre niente');
  perform growup_test.deve_fallire('select id from public.partners', 'anon non legge i partner');
  perform growup_test.deve_fallire('select id from public.activities', 'anon non legge le attività');
  perform growup_test.deve_fallire($q$select public.entra_con_chiave('x')$q$, 'anon non entra senza sessione');

  -- ---- Un telefono anonimo non collegato non vede niente ----
  perform growup_test.come(u7);
  perform growup_test.ok(public.collega_profilo() is null, 'telefono nuovo: nessun profilo');
  perform growup_test.ok((select count(*) from public.partners) = 0, 'telefono non collegato non vede partner');
  perform growup_test.deve_fallire($q$select public.entra_con_chiave('00000000000000000000000000000000')$q$, 'chiave sbagliata');

  -- ---- La radice entra con la sua chiave, da due telefoni (Stefano e Alessia) ----
  perform growup_test.come(u1);
  perform growup_test.ok(public.entra_con_chiave(k_r)->>'stato' = 'attivo', 'la radice entra e diventa attiva');
  perform growup_test.ok(not (public.collega_profilo() ? 'chiave_hash'), 'il profilo non espone l''impronta');
  perform growup_test.deve_fallire('select chiave_hash from public.partners', 'chiave_hash non leggibile');
  perform growup_test.come(u6);
  perform growup_test.ok(public.entra_con_chiave(upper(k_r))->>'nome' = 'Radice Test', 'secondo telefono sullo stesso profilo');

  -- ---- Iscrizioni dai link d'invito ----
  perform growup_test.come(u2);
  perform growup_test.deve_fallire($q$select public.entra_con_invito('RRRR22')$q$, '041: il vecchio link generico non fa entrare');
  perform growup_test.deve_fallire($q$select public.entra_con_invito('00000000000000000000000000000000')$q$, 'invito inesistente');
  k_e := growup_test.invito(r, 'Anna Test', '2000001');
  perform growup_test.deve_fallire(format('select public.entra_con_invito(%L, current_date - 5)', k_e),
                                   '079: all''ingresso la data di iscrizione non si scrive più');
  k_a := public.entra_con_invito(k_e)->>'chiave';
  a := (public.collega_profilo()->>'id')::uuid;
  perform growup_test.ok(public.collega_profilo()->>'data_iscrizione' is null, '079: chi entra fuori dalla mappa non ha la data di iscrizione');
  perform growup_test.deve_fallire(format('update public.partners set data_iscrizione = date %L where id = %L', '2026-07-01', a),
                                   '079: la propria data di iscrizione non si cambia a mano');
  perform growup_test.ok((public.collega_profilo()->>'sponsor_id')::uuid = r, 'A agganciata a R');
  perform growup_test.ok(public.collega_profilo()->>'nome' = 'Anna Test' and public.collega_profilo()->>'codice_amway' = '2000001',
                         '041: nome e codice Amway sono quelli scritti da chi invita');
  perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', growup_test.invito(r, 'A', '2000009')),
                                   'secondo profilo dallo stesso telefono');
  execute 'reset role';

  perform growup_test.come(u3);
  b := (public.entra_con_invito(growup_test.invito(a, 'Bruno Test', '2000002'), 'path_to_bronze')->'profilo'->>'id')::uuid;
  perform growup_test.come(u4);
  perform growup_test.deve_fallire(format('select public.entra_con_invito(%L, null, null, 0, 7)', growup_test.invito(r, 'C', '2000003')),
                                   'pin inesistente');
  c := (public.entra_con_invito(growup_test.invito(r, 'Carla Test', '2000003'), null, null, 0, 9)->'profilo'->>'id')::uuid;
  perform growup_test.ok((public.collega_profilo()->>'percentuale_iniziale')::int = 9, 'pin 9% registrato senza qualifica Bronze');
  execute 'reset role';
  perform growup_test.ok((select sponsor_id from public.partners where id = b) = a, 'B agganciato ad A');

  -- ---- 033: chi non è ancora nella mappa resta "in attesa": l'upline vede solo il nome ----
  perform growup_test.come(u2);  -- A (in attesa)
  perform growup_test.ok((select count(*) from public.partners) = 1, 'in attesa: A non vede B (in attesa anche lui), vede solo sé');
  perform growup_test.ok((select mio from public.in_attesa() where id = b) and (select count(*) from public.in_attesa()) = 1,
                         'A vede B per nome in «In attesa della mappa»');
  perform growup_test.come(u1);  -- R
  perform growup_test.ok(not exists (select 1 from public.partners where id in (a, b, c)), 'R non vede chi è in attesa');
  perform growup_test.ok((select count(*) from public.in_attesa()) = 3 and not (select mio from public.in_attesa() where id = b),
                         'R vede i tre in attesa per nome (B non è suo diretto)');
  perform growup_test.deve_fallire(format('select public.importa_mappa(current_date, now(), %L, %L, %L, %L)',
                         '{"codice":"2000001"}', '[]', '{}', '{}'), 'non per R: il report non è suo');
  perform growup_test.come(u2);
  perform growup_test.deve_fallire(format('select public.importa_mappa(current_date, now(), %L, %L, %L, %L)',
                         '{"codice":"2000001"}', '[]', '{}', '{}'), 'chi è in attesa non può importare');
  execute 'reset role';
  -- come dopo un import della mappa: A, B e C sono nel report
  update public.partners set confermato_il = now() where id in (a, b, c);

  -- ---- Visibilità: io e la mia downline, mai sopra né di lato ----
  perform growup_test.come(u2);  -- A
  perform growup_test.ok((select count(*) from public.partners) = 2, 'A vede solo sé e B');
  perform growup_test.ok(not exists (select 1 from public.partners where id in (r, c)), 'A non vede lo sponsor né la collega C');
  perform growup_test.deve_fallire('select * from public.accessi', 'accessi non leggibili');
  perform growup_test.come(u3);  -- B
  perform growup_test.ok((select count(*) from public.partners) = 1, 'B vede solo sé');
  perform growup_test.come(u6);  -- R dal secondo telefono
  perform growup_test.ok((select count(*) from public.partners) = 4, 'R vede tutta la downline a qualsiasi profondità');

  -- ---- Attività ----
  perform growup_test.come(u2);  -- A
  insert into public.activities (partner_id, tipo) values (a, 'contatto');
  -- 063: i VP vengono solo dalla mappa: niente più ordini e rettifiche scritti a mano (quelli vecchi restano)
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo, vp) values (%L, 'ordine', 60)$q$, a),
                                   '063: niente più ordini scritti a mano');
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo, vp) values (%L, 'rettifica', -10)$q$, a),
                                   '063: niente più «Aggiorna il totale»');
  execute 'reset role';
  insert into public.activities (partner_id, tipo, vp, inserito_da) values (a, 'ordine', 60, a);   -- un ordine di prima della 063
  perform growup_test.come(u2);  -- A
  perform growup_test.ok(exists (select 1 from public.activities where tipo = 'ordine' and partner_id = a), '063: gli ordini vecchi restano');
  perform growup_test.deve_fallire(format($q$update public.activities set tipo = 'ordine', vp = 5 where tipo = 'contatto' and partner_id = %L$q$, a),
                                   '063: un''attività non diventa un ordine');
  perform growup_test.ok((select inserito_da from public.activities where tipo = 'contatto') = a, 'inserito_da registrato dal server');
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo) values (%L, 'contatto')$q$, b),
                                   'A non scrive attività di B (B è attivo)');
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo, inserito_da) values (%L, 'contatto', %L)$q$, a, a),
                                   'inserito_da non si sceglie dal telefono');
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo) values (%L, 'ordine')$q$, a), 'un ordine senza VP');
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo, vp) values (%L, 'ordine', -5)$q$, a), 'un ordine negativo');
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo, vp) values (%L, 'contatto', 5)$q$, a), 'VP su un contatto');
  perform growup_test.ok((select ultimo_aggiornamento from public.partners where id = a) is not null, 'ultimo_aggiornamento si muove quando A scrive');

  perform growup_test.come(u3);  -- B
  insert into public.activities (partner_id, tipo) values (b, 'piano');
  perform growup_test.ok((select count(*) from public.activities) = 1, 'B non vede le attività di A');
  perform growup_test.ok(growup_test.righe($q$delete from public.activities where tipo = 'contatto'$q$) = 0, 'B non cancella le attività di A');

  perform growup_test.come(u4);  -- C
  perform growup_test.ok((select count(*) from public.activities) = 0, 'C non vede le attività della collega A');

  perform growup_test.come(u2);  -- A
  perform growup_test.ok((select count(*) from public.activities) = 3, 'A vede le sue e quelle di B');
  perform growup_test.ok(growup_test.righe($q$update public.activities set quantita = 5 where tipo = 'piano'$q$) = 0,
                         'A non modifica i dati di B (B è attivo)');
  perform growup_test.ok(growup_test.righe($q$delete from public.activities where tipo = 'contatto'$q$) = 1, 'A cancella una sua attività');

  -- ---- Obiettivi: settimana per contatti e piani, mese per i VP ----
  insert into public.goals (partner_id, settimana, obiettivo_contatti, obiettivo_piani) values (a, date '2026-10-12', 10, 3);
  insert into public.goals (partner_id, settimana, obiettivo_contatti, obiettivo_piani) values (a, date '2026-10-12', 12, 3)
  on conflict (partner_id, settimana) do update
    set partner_id = excluded.partner_id, settimana = excluded.settimana,
        obiettivo_contatti = excluded.obiettivo_contatti, obiettivo_piani = excluded.obiettivo_piani;
  perform growup_test.ok((select obiettivo_contatti from public.goals) = 12, 'A modifica i suoi obiettivi (upsert)');
  insert into public.monthly_goals (partner_id, mese, obiettivo_vp) values (a, date '2026-10-01', 100)
  on conflict (partner_id, mese) do update set partner_id = excluded.partner_id, mese = excluded.mese, obiettivo_vp = excluded.obiettivo_vp;
  perform growup_test.ok((select obiettivo_vp from public.monthly_goals) = 100, 'obiettivo VP del mese');
  perform growup_test.deve_fallire(format($q$insert into public.goals (partner_id, settimana) values (%L, date '2026-10-13')$q$, a), 'la settimana parte di lunedì');
  perform growup_test.deve_fallire(format($q$insert into public.monthly_goals (partner_id, mese) values (%L, date '2026-10-13')$q$, a), 'il mese parte dal giorno 1');
  perform growup_test.deve_fallire(format($q$insert into public.goals (partner_id, settimana) values (%L, date '2026-10-12')$q$, b), 'A non scrive gli obiettivi di B');
  perform growup_test.come(u3);  -- B
  perform growup_test.ok((select count(*) from public.goals) + (select count(*) from public.monthly_goals) = 0, 'B non vede gli obiettivi di A');

  -- ---- Profilo: campi protetti ----
  perform growup_test.come(u2);  -- A
  perform growup_test.deve_fallire('update public.partners set sponsor_id = null where id = public.my_partner_id()', 'A non cambia sponsor');
  perform growup_test.deve_fallire('update public.partners set is_admin = true where id = public.my_partner_id()', 'A non si fa admin');
  perform growup_test.deve_fallire($q$update public.partners set stato = 'gestito' where id = public.my_partner_id()$q$, 'A non cambia stato');
  perform growup_test.deve_fallire($q$update public.partners set chiave_hash = 'x' where id = public.my_partner_id()$q$, 'A non scrive l''impronta');
  perform growup_test.deve_fallire($q$insert into public.partners (nome) values ('Fantasma')$q$, 'nessun profilo fuori da entra_con_invito');
  perform growup_test.deve_fallire(format('insert into public.accessi (user_id, partner_id) values (auth.uid(), %L)', r),
                                   'nessuno si collega da solo a un altro profilo');
  perform growup_test.ok(growup_test.righe($q$update public.partners set nome = 'Anna T.' where id = public.my_partner_id()$q$) = 1, 'A cambia il suo nome');
  perform growup_test.ok(growup_test.righe(format($q$update public.partners set nome = 'X' where id = %L$q$, b)) = 0, 'A non cambia il nome di B (attivo)');

  -- ---- Chiavi: cambio e recupero ----
  perform growup_test.come(u5);  -- A dal computer, con la chiave ricevuta all'iscrizione
  perform growup_test.ok(public.entra_con_chiave(k_a)->>'nome' = 'Anna T.', 'A entra dal secondo dispositivo');
  k_a2 := public.cambia_chiave();   -- il computer resta dentro, il telefono (u2) viene scollegato
  perform growup_test.come(u2);
  perform growup_test.ok(public.collega_profilo() is null, 'cambio chiave: gli altri dispositivi sono scollegati');
  perform growup_test.deve_fallire(format('select public.entra_con_chiave(%L)', k_a), 'la vecchia chiave non vale più');
  perform growup_test.ok(public.entra_con_chiave(k_a2)->>'nome' = 'Anna T.', 'la chiave nuova funziona');
  perform growup_test.come(u5);
  perform growup_test.ok(public.collega_profilo()->>'nome' = 'Anna T.', 'chi ha cambiato la chiave resta dentro');
  perform growup_test.deve_fallire(format('select public.nuova_chiave_per(%L)', b), 'A non genera chiavi per B');
  perform growup_test.come(u1);  -- R admin
  perform growup_test.ok(length(public.nuova_chiave_per(b)) = 32, 'l''admin genera una chiave nuova per B');
  perform growup_test.come(u3);  -- B
  perform growup_test.ok(public.collega_profilo() is null, 'chiave rigenerata: i vecchi dispositivi di B sono scollegati');

  -- ---- Amministrazione ----
  perform growup_test.come(u5);  -- A
  perform growup_test.ok((select count(*) from public.stage_requirements) = 19, 'tutti leggono le 19 tappe e qualifiche');
  perform growup_test.ok(growup_test.righe('update public.stage_requirements set vp_personali = 1') = 0, 'A non modifica i requisiti');
  perform growup_test.come(u6);  -- R admin
  perform growup_test.ok(growup_test.righe('update public.stage_requirements set descrizione = descrizione') = 19, 'l''admin modifica i requisiti');

  -- ---- Prendere possesso di un profilo creato da altri, con la sua chiave ----
  execute 'reset role';
  insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway) values ('Dario Test', a, 'gestito', a, '2000004')
  returning id into d;
  perform growup_test.deve_fallire(format('select public.nuova_chiave_per(%L)', d), '041: niente link personale per chi non è mai entrato');
  update public.partners set chiave_hash = public.impronta('11111111111111111111111111111111') where id = d;
  insert into public.activities (partner_id, tipo, inserito_da) values (d, 'contatto', a);
  perform growup_test.come(u7);
  perform growup_test.deve_fallire($q$select public.entra_con_chiave('11111111111111111111111111111111')$q$,
                                   '041: chi non è mai entrato non entra con una chiave, solo con un invito');
  perform growup_test.ok(public.entra_con_invito(growup_test.invito(a, 'Dario Test', '2000004'))->'profilo'->>'stato' = 'attivo',
                         '041: D entra con l''invito di A, prende il suo profilo e diventa attivo');
  perform growup_test.ok((select count(*) from public.activities) = 1, 'D ritrova il suo storico');
  perform growup_test.ok((select count(*) from public.partners) = 1, 'nessun duplicato');

  -- ---- I codici Amway di chi usa l'app (dati all'ingresso; D li riceve qui) ----
  execute 'reset role';
  update public.partners set codice_amway = '2000004' where id = d;
  perform growup_test.ok((select codice_amway from public.partners where id = a) = '2000001'
                         and (select codice_amway from public.partners where id = b) = '2000002', 'il codice dato all''ingresso è salvato');
  insert into public.activities (partner_id, tipo, vp) values (r, 'ordine', 120), (b, 'ordine', 150), (c, 'ordine', 100);

  -- ---- Le funzioni degli inserimenti a mano sono chiuse ----
  perform growup_test.come(u1);  -- R admin
  perform growup_test.ok(to_regprocedure('public.aggiungi_partner(text,uuid,date,text,int,date,int)') is null
                         and to_regprocedure('public.aggiungi_con_codice(text,uuid,text,date,text,int,date,int)') is null
                         and to_regprocedure('public.inserisci_in_mezzo(text,uuid[],date,text,int,date,int)') is null
                         and to_regprocedure('public.inserisci_in_mezzo_con_codice(text,uuid[],text,date,text,int,date,int)') is null,
                         '079: le vecchie funzioni degli inserimenti a mano (con la data scritta a mano) non ci sono più');
  perform growup_test.deve_fallire(format('select public.cambia_sponsor(%L, %L)', d, c), 'niente più "cambia sponsor", neanche per l''admin');
  perform growup_test.ok(to_regprocedure('public.link_per_gestito(uuid)') is null
                         and to_regprocedure('public.iscrivi_con_codice(text,text,date,text,date,integer,integer)') is null
                         and to_regprocedure('public.entra_con_invito(text,text,text,date,text,date,integer,integer)') is null,
                         '041: niente più link per le persone senza app né ingressi senza invito personale');

  -- ---- Import della rete (033: le persone importate le vede tutta la upline) ----
  perform growup_test.come(u5);  -- A
  perform growup_test.deve_fallire($q$select public.importa_mappa(current_date, now(), '{"codice":"9999999","vpp":0}', '[]', '{}', '{}')$q$,
                                   'il report di un altro partner è rifiutato');
  perform growup_test.ok(to_regprocedure('public.importa_rete(date,jsonb,jsonb,jsonb,text[],uuid[])') is null, '049: la vecchia importa_rete non c''è più');
  x := null;
  perform growup_test.ok((public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"2000002","nome":"Bruno","sponsor":"2000001"},{"codice":"3000001","nome":"Elena Test","sponsor":"2000002","vpp":40,"vpg":40},
        {"codice":"3000002","nome":"Fabio Test","sponsor":"2000001","vpp":0,"vpg":0}]',
      '{3000002}', '{}')->>'aggiunte')::int = 2, 'A importa E (sotto B) e F (sotto di lei)');
  e := (select id from public.partners where codice_amway = '3000001');
  f := (select id from public.partners where codice_amway = '3000002');
  perform growup_test.ok((select count(*) from public.partners where id in (e, f)) = 2, 'A vede le sue persone importate');
  perform growup_test.ok((select count(*) from public.nascosti where nascosto_id = f) = 1, 'F importata e già nascosta, come scelto nell''anteprima');
  execute 'reset role';
  perform growup_test.ok((select sponsor_id = b and stato = 'gestito' and gestore_id = a from public.partners where id = e),
                         'E è sotto B, senza app, importata da A');
  perform growup_test.come(u3);  -- B
  perform growup_test.come(u1);  -- B era stato scollegato dalla chiave rigenerata: l'admin gliene dà una nuova
  k_e := public.nuova_chiave_per(b);
  perform growup_test.come(u3);
  perform public.entra_con_chiave(k_e);
  perform growup_test.ok(exists (select 1 from public.partners where id = e), '033: B vede E, sotto di lui nella mappa, anche se l''ha importata A');
  perform growup_test.come(u1);  -- R
  perform growup_test.ok((select count(*) from public.partners where id in (e, f)) = 2, '033: R vede le persone importate da A (sono nella sua mappa)');
  perform growup_test.ok((select count(*) from public.nascosti) = 0, 'R non vede le persone nascoste da A');
  -- 048: senza codice Amway nell'app non si importa (il file non lo salva più): il codice arriva dall'invito
  perform growup_test.deve_fallire($q$select public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":1,"vpg":1}', '[]', '{}', '{}')$q$,
                                   '048: chi non ha il codice Amway nell''app non importa');
  execute 'reset role';
  update public.partners set codice_amway = '1000000' where id = r;
  perform growup_test.come(u1);
  -- 033: R importa la sua mappa: E c'è già (una sola struttura), nessuna copia
  perform growup_test.ok((public.importa_mappa(current_date, now(),
      '{"codice":"1000000","vpp":120,"vpg":470,"percentuale":3,"linee":[{"codice":"2000001","vpg":250},{"codice":"2000003","vpg":100}]}',
      '[{"codice":"2000001","nome":"Anna","sponsor":"1000000"},{"codice":"2000002","nome":"Bruno","sponsor":"2000001"},{"codice":"3000001","nome":"Elena copia di R","sponsor":"2000002","vpp":45}]',
      '{}', '{}')->>'aggiunte')::int = 0, '033: R importa: E è già nella struttura, nessuna copia');
  perform growup_test.deve_fallire($q$select public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":1,"vpg":1}', '[]', '{}', '{}')$q$,
                                   '048: la mappa di un altro (codice della riga 1 diverso dal mio) è rifiutata');
  perform growup_test.come(u5);  -- A
  perform growup_test.ok((select count(*) from public.partners where codice_amway = '3000001') = 1, '033: una sola E per tutti');
  perform growup_test.deve_fallire(format('select public.imposta_codice_amway(%L, %L)', f, '3000001'), 'tra le mie importate il codice è unico');
  perform growup_test.deve_fallire(format('select public.imposta_codice_amway(%L, %L)', b, '2222222'), 'A non cambia il codice di B, che usa l''app');

  -- ---- Calcoli per chi guarda: nessun doppio conteggio ----
  -- vista di A: dalla sua mappa 100 di gruppo (60 suoi + E 40); i 150 VP scritti a mano da B li vede solo B (034)
  -- vista di R: dal suo report R 120 e 470 di gruppo con 2 linee; A 250 come per A
  perform growup_test.come(u5);  -- A
  select * into x from public.riepilogo_mese(current_date) where partner_id = a;
  perform growup_test.ok(x.vp_gruppo = 100, '034: A: VP di gruppo senza gli ordini a mano di B (' || x.vp_gruppo || ')');
  perform growup_test.ok((select count(*) from public.riepilogo_mese(current_date)) = 5, 'A: riepilogo di sé, B, D, E, F');
  perform growup_test.come(u1);  -- R
  select * into x from public.riepilogo_mese(current_date) where partner_id = a;
  perform growup_test.ok(x.vp_gruppo = 100, '033: R vede i numeri ufficiali della mappa di A (100), non gli ordini a mano di B (' || x.vp_gruppo || ')');
  select * into x from public.riepilogo_mese(current_date) where partner_id = r;
  perform growup_test.ok(x.vp_gruppo = 470 and x.linee_attive = 2 and x.vp_personali = 120, 'R: dal report 120 personali, 470 di gruppo, 2 linee attive (' || x.vp_gruppo || ')');
  perform growup_test.come(u4);  -- C
  perform growup_test.ok((select count(*) from public.riepilogo_mese(current_date)) = 1, 'C vede solo sé');

  -- ---- Ingresso con il codice: chi è già importato prende il suo profilo ----
  execute 'reset role';
  insert into auth.users (id, aud, role) select ('00000000-0000-0000-0000-0000000000b' || i)::uuid, 'authenticated', 'authenticated'
  from generate_series(1, 4) i;
  perform growup_test.come('00000000-0000-0000-0000-0000000000b1');
  perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', growup_test.invito(r, 'Anna bis', '2000001')),
                                   'codice di chi usa già l''app: rifiutato');
  perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', growup_test.invito(c, 'Fabio', '3000002')),
                                   'codice importato in un''altra linea: rifiutato');
  perform growup_test.ok(public.entra_con_invito(growup_test.invito(b, 'Elena Vera', '3000001'))->'profilo'->>'id' = e::text,
                         'E entra dal link di B con il suo codice e prende il profilo importato da A');
  execute 'reset role';
  perform growup_test.ok((select stato = 'attivo' and sponsor_id = b and gestore_id is null and nome = 'Elena Vera' from public.partners where id = e),
                         'E ora usa l''app, sotto B');
  perform growup_test.ok((select invitato_da = b and invitato_il is not null from public.partners where id = e),
                         '066: E era già nella mappa: chi l''ha invitata (B) resta segnato');
  perform growup_test.ok((select count(*) from public.partners where codice_amway = '3000001') = 1, 'la copia di R è sparita');
  perform growup_test.ok((select vpp from public.numeri_mese where partner_id = e and mese = date_trunc('month', current_date)::date) = 40,
                         'E ritrova i VPP importati (numeri ufficiali della mappa)');
  perform growup_test.come(u1);  -- R
  perform growup_test.ok(exists (select 1 from public.partners where id = e), 'ora R vede E');
  perform growup_test.come(u3);  -- B
  perform growup_test.ok(exists (select 1 from public.partners where id = e), 'ora B vede E');
  perform growup_test.come(u5);  -- A
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo) values (%L, 'contatto')$q$, e),
                                   'E usa l''app: A non scrive più per lei');
  -- un codice nuovo: profilo nuovo sotto chi invita
  perform growup_test.come('00000000-0000-0000-0000-0000000000b2');
  perform growup_test.ok((public.entra_con_invito(growup_test.invito(c, 'Gino Test', '3000005'))->'profilo'->>'sponsor_id')::uuid = c,
                         'codice nuovo: sotto chi invita');
  g := public.my_partner_id();

  -- ---- L'import mette chi usa l'app sotto il suo sponsor del report ----
  perform growup_test.come(u5);  -- A: D (usa l'app, sotto A) secondo il report è di B
  perform growup_test.ok((public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60}',
      '[{"codice":"2000004","nome":"Dario","sponsor":"2000002"},{"codice":"2000002","nome":"Bruno","sponsor":"2000004"}]', '{}', '{}')->>'spostate')::int = 1,
      'A importa: D va sotto B; il giro B sotto D viene ignorato');
  execute 'reset role';
  perform growup_test.ok((select sponsor_id from public.partners where id = d) = b and (select sponsor_id from public.partners where id = b) = a,
                         'D sotto B, B resta sotto A');
  perform growup_test.come(u4);  -- C: chi non vede non sposta
  perform growup_test.ok((public.importa_mappa(current_date, now(), '{"codice":"2000003","vpp":100}',
      '[{"codice":"3000009","nome":"Ivo Test","sponsor":"2000001","vpp":0},{"codice":"2000004","nome":"Dario","sponsor":"2000003"},
        {"codice":"3000010","nome":"Sotto Ivo","sponsor":"3000009","vpp":0}]', '{}', '{}')->>'ignorate')::int = 3,
      '049: C non può toccare un''altra linea: le righe con uno sponsor fuori dalla sua downline si ignorano');
  execute 'reset role';
  perform growup_test.ok((select sponsor_id from public.partners where id = d) = b, 'C non sposta D (non è nel suo gruppo)');
  perform growup_test.ok(not exists (select 1 from public.partners where codice_amway in ('3000009', '3000010')),
                         '049: e non crea persone attaccate a un''altra linea (né chi sta sotto di loro nel file)');

  -- ---- Non più nel report: nessuno si cancella, resta segnato e nascosto ----
  perform growup_test.come(u4);  -- C, un'altra linea
  perform growup_test.deve_fallire(format($q$select public.importa_mappa(current_date, now(), '{"codice":"2000003"}', '[]', '{}', '{%s}')$q$, f),
                                   '033: chi è in un''altra linea non segna F fuori dal report');
  perform growup_test.come(u5);  -- A
  perform growup_test.ok((public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60}', '[]', '{}', array[f])->>'fuori')::int = 1,
                         'A: F non è più nel report');
  perform growup_test.ok(not exists (select 1 from public.partners where id = f)
                         and not exists (select 1 from public.struttura_visibile() where id = f), '050: F non è più nella mappa: A non la vede più');
  execute 'reset role';
  perform growup_test.ok(exists (select 1 from public.partners where id = f and fuori_report_dal is not null and fuori_mappa_il is not null),
                         '050: i dati di F restano conservati, nel caso rientri');
  perform growup_test.come(u5);
  perform growup_test.ok((public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60}',
      '[{"codice":"3000002","nome":"Fabio Test","sponsor":"2000001","vpp":0}]', '{}', '{}')->>'aggiunte')::int = 0, 'F torna nel report: niente doppioni');
  perform growup_test.ok(exists (select 1 from public.partners where id = f and fuori_report_dal is null), 'F torna nel report: segno tolto');

  -- ---- Nascoste: solo per chi le nasconde ----
  insert into public.nascosti (partner_id, nascosto_id) values (a, b);
  perform growup_test.deve_fallire(format('insert into public.nascosti (partner_id, nascosto_id) values (%L, %L)', a, c), 'A non nasconde chi non vede');
  perform growup_test.deve_fallire(format('insert into public.nascosti (partner_id, nascosto_id) values (%L, %L)', b, d), 'A non scrive le nascoste di B');
  perform growup_test.ok(exists (select 1 from public.riepilogo_mese(current_date) where partner_id = b), 'B nascosto resta nei numeri di A');
  perform growup_test.come(u1);  -- R
  perform growup_test.ok((select count(*) from public.nascosti) = 0, 'R non vede le nascoste di A');

  -- ---- Fase 2, blocco 2: conferma del punto di partenza ----
  execute 'reset role';
  perform growup_test.ok((select partenza_confermata_il is null from public.partners where id = c),
                         'C ha dichiarato il pin 9%: punto di partenza da confermare');
  perform growup_test.ok((select partenza_confermata_il is not null from public.partners where id = a),
                         'A partiva da zero: niente da confermare');
  -- 019: nessuno conferma più; ognuno corregge solo il proprio punto di partenza
  perform growup_test.come(u1);  -- R, sponsor di C
  perform growup_test.deve_fallire(format('select public.conferma_partenza(%L, null, 6)', c), 'lo sponsor non conferma più (funzione chiusa)');
  perform growup_test.come(u4);  -- C corregge il suo: 9% → 6%
  perform growup_test.ok((public.modifica_partenza(null, 6)->>'percentuale_iniziale')::int = 6, 'C corregge il proprio punto di partenza');
  perform growup_test.deve_fallire('select public.modifica_partenza(null, 7)', 'percentuale non valida rifiutata');
  perform growup_test.deve_fallire('select public.modifica_partenza(''inesistente'')', 'qualifica non valida rifiutata');
  perform growup_test.come(u1);  -- R: modifica_partenza cambia solo il proprio profilo
  perform public.modifica_partenza(null, null);
  execute 'reset role';
  perform growup_test.ok((select percentuale_iniziale = 6 from public.partners where id = c), 'R non tocca il punto di partenza di C');
  perform growup_test.ok(not has_function_privilege('anon', 'public.modifica_partenza(text, int, date, int)', 'execute'),
                         'chi non è entrato non può modificare');

  -- ---- Mesi chiusi e storico per chi guarda ----
  perform growup_test.come(u5);  -- A
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo, vp, data) values (%L, 'contatto', null, current_date - 70)$q$, a),
                                   'niente registrazioni in un mese chiuso');
  perform growup_test.deve_fallire(format($q$insert into public.activities (partner_id, tipo, data) values (%L, 'contatto', current_date + 3)$q$, a),
                                   'niente registrazioni nel futuro');
  perform growup_test.deve_fallire(format($q$select public.importa_mappa(current_date - 100, now(), '{"codice":"2000001","vpp":1}', '[]', '{}', '{}')$q$),
                                   'una mappa di un mese precedente non rifà la struttura');
  mese_prec := (date_trunc('month', current_date) - interval '1 day')::date;
  perform growup_test.ok(not public.mese_aperto(current_date - 70), 'mese_aperto: due mesi fa no');
  perform growup_test.ok(public.mese_aperto(current_date), 'mese_aperto: oggi sì');
  -- 075: niente termine del giorno 5: il mese precedente resta aperto in qualsiasi giorno del mese in corso
  perform growup_test.ok(public.mese_aperto((date_trunc('month', current_date) - interval '1 month')::date)
                         and public.mese_aperto((date_trunc('month', current_date) - interval '1 day')::date),
                         '075: mese_aperto: il mese precedente sì, dal 1° all''ultimo giorno');
  perform growup_test.ok(not public.mese_aperto((date_trunc('month', current_date) - interval '1 month' - interval '1 day')::date),
                         '075: mese_aperto: due mesi fa no');
  perform growup_test.ok(not exists (select 1 from public.settings where chiave = 'chiusura_mese_giorno'),
                         '075: l''impostazione del giorno di chiusura non c''è più');
  execute 'reset role';
  -- 063: si congelano solo i numeri di chi ha la mappa del mese (qui solo A)
  insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (a, date_trunc('month', mese_prec)::date, 55, 155, now());
  perform growup_test.ok(public.chiudi_mese(mese_prec) > 0, 'chiusura del mese precedente');
  perform growup_test.ok(not exists (select 1 from public.monthly_totals where partner_id <> a) and exists (select 1 from public.monthly_totals),
                         '063: congelati solo i numeri di chi ha la mappa');
  perform growup_test.come(u5);  -- A
  perform growup_test.ok((select count(*) from public.riepilogo_mese(mese_prec) where chiuso) > 0
                         and (select vp_personali = 55 and vp_gruppo = 155 from public.riepilogo_mese(mese_prec) where partner_id = a)
                         and (select vp_personali is null from public.riepilogo_mese(mese_prec) where partner_id = b),
                         'A legge il mese chiuso: i numeri della mappa, senza mappa nessun numero');
  execute 'reset role';
  delete from public.numeri_mese where partner_id = a and mese = date_trunc('month', mese_prec)::date;
  perform growup_test.come(u5);
  perform growup_test.ok(not exists (select 1 from public.monthly_totals where visto_da <> a), 'A legge solo il suo storico');
  perform growup_test.deve_fallire(format($q$insert into public.monthly_totals (visto_da, partner_id, mese) values (%L, %L, date '2026-01-01')$q$, a, a),
                                   'lo storico non si scrive dal telefono');
  perform growup_test.deve_fallire('update public.monthly_totals set vp_gruppo = 99999', 'lo storico non si modifica');
  perform growup_test.deve_fallire('select public.chiudi_mese(current_date)', 'la chiusura non si lancia dal telefono');
  perform growup_test.ok((select count(*) from public.percent_levels) = 7, 'tutti leggono le soglie delle percentuali');
  perform growup_test.ok(growup_test.righe('update public.percent_levels set vp_gruppo = 1') = 0, 'A non modifica le soglie');

  -- ---- Nessuno cancella: né sponsor e upline, né l'admin ----
  perform growup_test.come(u5);  -- A
  perform growup_test.deve_fallire(format('select public.cancella_partner(%L)', d), 'A non cancella D');
  perform growup_test.deve_fallire(format('select public.cancella_partner(%L)', f), 'A non cancella F, che ha importato');
  perform growup_test.come(u1);  -- R admin
  perform growup_test.deve_fallire(format('select public.cancella_partner(%L)', d), 'neanche l''admin cancella');
  perform growup_test.deve_fallire(format('delete from public.partners where id = %L', d), 'niente cancellazioni dirette');
  execute 'reset role';
  perform growup_test.ok(exists (select 1 from public.partners where id = d), 'D c''è ancora');
  k := e;

  -- ---- Numeri ufficiali dal report e Platino (017) ----
  perform growup_test.come(u1);  -- R importa: P (Platino, gruppo nascosto) sotto A
  perform public.importa_mappa(current_date, now(),
    '{"codice":"1000000","vpp":120,"vpg":9500,"percentuale":18,"linee":[{"codice":"2000001","vpg":3173},{"codice":"2000003","vpg":2905},{"codice":"9000001","vpg":1528}]}',
    '[{"codice":"2000001","nome":"Anna","sponsor":"1000000","vpg":3173,"percentuale":12,"linee":[]},
      {"codice":"4100001","nome":"Bianca Platini","sponsor":"2000001","vpp":0,"vpg":5300,"percentuale":15,"linee":[],"nascoste":true}]', '{}', '{}');
  h := (select id from public.partners where codice_amway = '4100001');
  select * into x from public.riepilogo_mese(current_date) where partner_id = r;
  perform growup_test.ok(x.da_report and x.vp_gruppo = 9500 and x.percentuale = 18 and x.linee_attive = 3,
                         'R: VPG, percentuale e linee dal report');
  perform growup_test.ok(x.qualifica is null, '086: R al 18% con 120 VP personali (ne servono 200): nessun nome, solo «18%» (' || coalesce(x.qualifica, '-') || ')');
  select * into x from public.riepilogo_mese(current_date) where partner_id = h;
  perform growup_test.ok(x.vp_gruppo = 5300 and x.percentuale = 15 and x.linee_nascoste, 'Platino: VPG ufficiale, linee nascoste');
  select * into x from public.riepilogo_mese(current_date) where partner_id = a;
  perform growup_test.ok(x.vp_gruppo = 3173 and x.percentuale = 12, 'R vede i numeri ufficiali di A');
  perform growup_test.come(u5);  -- 033: A vede i suoi numeri ufficiali anche se il report l'ha importato R
  perform growup_test.ok((select da_report and vp_gruppo = 3173 from public.riepilogo_mese(current_date) where partner_id = a), '033: A ha i suoi numeri dal report di R');
  perform growup_test.ok(exists (select 1 from public.numeri_mese where partner_id = a) and not exists (select 1 from public.numeri_mese where partner_id = r),
                         '033: A legge i suoi numeri, non quelli di R (sopra di lei)');
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.ok(not exists (select 1 from public.numeri_mese where partner_id in (a, r)), '033: un''altra linea non legge i numeri');

  -- ---- Chi entra in attesa va al suo posto con la mappa: sotto una persona importata ----
  execute 'reset role';
  insert into auth.users (id, aud, role) select ('00000000-0000-0000-0000-0000000000c' || i)::uuid, 'authenticated', 'authenticated'
  from generate_series(1, 3) i;
  perform growup_test.come('00000000-0000-0000-0000-0000000000c1');
  f := (public.entra_con_invito(growup_test.invito(r, 'Nora Sotto', '4000002'))->'profilo'->>'id')::uuid;
  execute 'reset role';
  perform growup_test.ok((select sponsor_id = r and confermato_il is null from public.partners where id = f), '041: N entra in attesa sotto chi l''ha invitata');
  update public.partners set sponsor_id = h, confermato_il = now() where id = f;  -- come dopo un import della mappa
  perform growup_test.come(u1);
  perform growup_test.ok((select sponsor_id from public.struttura_visibile() where id = f) = h, 'R vede N sotto il Platino');
  perform growup_test.come(u5);  -- 033: A vede anche il Platino importato da R, e N sotto di lui
  perform growup_test.ok((select sponsor_id from public.struttura_visibile() where id = f) = h
                         and exists (select 1 from public.struttura_visibile() where id = h), '033: A vede il Platino e N sotto di lui, come R');
  perform growup_test.ok(exists (select 1 from public.riepilogo_mese(current_date) where partner_id = f and sponsor_id = h), 'i numeri di A contano N');
  perform growup_test.ok(to_regprocedure('public.crea_invito_sopra(uuid,uuid[])') is null, '041: niente più «invito sopra»');

  -- ---- Il codice Amway lo corregge solo un admin ----
  perform growup_test.come(u5);  -- A
  perform growup_test.deve_fallire(format('select public.imposta_codice_amway(%L, %L)', a, '2000011'), 'A non cambia il suo codice');
  perform growup_test.come(u1);  -- R admin
  perform growup_test.ok(public.imposta_codice_amway(a, '2000011')->>'codice_amway' = '2000011', 'l''admin corregge il codice di A');
  perform public.imposta_codice_amway(a, '2000001');

  -- ---- Preferiti: solo persone del proprio gruppo, visibili solo a chi li ha segnati ----
  perform growup_test.come(u5);  -- A
  insert into public.preferiti (partner_id, preferito_id) values (a, b);
  perform growup_test.ok((select count(*) from public.preferiti) = 1, 'A segna B tra i preferiti');
  perform growup_test.deve_fallire(format('insert into public.preferiti (partner_id, preferito_id) values (%L, %L)', a, c), 'A non segna C (altra linea)');
  perform growup_test.deve_fallire(format('insert into public.preferiti (partner_id, preferito_id) values (%L, %L)', a, a), 'A non segna sé stessa');
  perform growup_test.deve_fallire(format('insert into public.preferiti (partner_id, preferito_id) values (%L, %L)', b, k), 'A non scrive i preferiti di B');
  perform growup_test.come(u4);  -- C
  perform growup_test.ok((select count(*) from public.preferiti) = 0, 'C non vede i preferiti di A');
  delete from public.preferiti;
  perform growup_test.come(u5);
  perform growup_test.ok((select count(*) from public.preferiti) = 1, 'C non cancella i preferiti di A');
  delete from public.preferiti where preferito_id = b;
  perform growup_test.ok((select count(*) from public.preferiti) = 0, 'A toglie B dai preferiti');

  -- ---- Il primo obiettivo: lo scrive solo la persona; l'upline vede cifra e data, non il perché ----
  perform growup_test.come(u3);  -- B
  insert into public.obiettivi (partner_id, cifra_mese, entro, perche) values (b, 360, current_date + 180, 'Per la famiglia');
  perform growup_test.ok((select perche from public.obiettivi) = 'Per la famiglia', 'B scrive e legge il suo obiettivo');
  update public.obiettivi set cifra_mese = 400 where partner_id = b;
  perform growup_test.ok((select cifra_mese from public.obiettivi) = 400, 'B corregge il suo obiettivo');
  perform growup_test.come(u5);  -- A, sponsor di B
  perform growup_test.ok((select count(*) from public.obiettivi) = 0, 'A non legge la tabella degli obiettivi di B');
  perform growup_test.ok((select cifra_mese from public.obiettivi_gruppo() where partner_id = b) = 400, 'A vede la cifra di B con obiettivi_gruppo()');
  perform growup_test.deve_fallire(format('insert into public.obiettivi (partner_id, cifra_mese, entro) values (%L, 100, current_date)', b), 'A non scrive l''obiettivo di B');
  update public.obiettivi set cifra_mese = 1 where partner_id = b;
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.ok(not exists (select 1 from public.obiettivi_gruppo() where partner_id = b), 'C non vede l''obiettivo di B');
  execute 'reset role';
  perform growup_test.ok((select cifra_mese from public.obiettivi where partner_id = b) = 400, 'A non ha cambiato l''obiettivo di B');
  perform growup_test.ok(not exists (select 1 from pg_proc where proname = 'obiettivi_gruppo' and 'perche' = any(proargnames)),
                         'obiettivi_gruppo non restituisce il perché');

  -- ---- 020: la Lista — nomi solo miei, l'upline vede i numeri ----
  execute 'reset role';
  att_prima := (select count(*) from public.activities where partner_id = b);
  perform growup_test.come(u3);  -- B
  insert into public.persone (nome, contatto) values ('Persona Prova', '333') returning id into pp;
  perform growup_test.ok((select proprietario = b and fase = 'lista' and esito is null from public.persone where id = pp), 'B aggiunge un nome alla sua lista');
  insert into public.passi (persona_id, tipo, come, reazione) values (pp, 'contatto', 'Telefono', 'Aperto, incuriosito');
  perform growup_test.ok((select fase = 'contattato' from public.persone where id = pp), 'il contatto porta la persona a Contattato');
  insert into public.passi (persona_id, tipo) values (pp, 'piano') returning id into pq;
  perform growup_test.ok((select fase = 'piano' from public.persone where id = pp), 'il piano porta la persona a Piano');
  insert into public.passi (persona_id, tipo, esito) values (pp, 'chiusura', 'cliente');
  perform growup_test.ok((select esito = 'cliente' from public.persone where id = pp), 'chiusura: cliente');
  perform growup_test.deve_fallire(format('insert into public.passi (persona_id, tipo) values (%L, ''chiusura'')', pp), 'una chiusura senza esito è rifiutata');
  perform growup_test.deve_fallire(format('update public.persone set fase = ''followup'' where id = %L', pp), 'la fase non si scrive a mano');
  insert into public.passi (persona_id, tipo, data, importato) values (pp, 'contatto', date '2020-01-15', true);
  execute 'reset role';
  perform growup_test.ok((select count(*) from public.activities where partner_id = b) = att_prima + 3
                         and exists (select 1 from public.activities where partner_id = b and tipo = 'cliente'),
                         'contatto, piano e cliente contati da soli (non il passo importato)');
  perform growup_test.come(u3);
  insert into public.passi (persona_id, tipo) values (pp, 'riapri');
  perform growup_test.ok((select esito is null from public.persone where id = pp), 'Riapri il percorso');
  update public.persone set nascosta_io = true where id = pp;
  perform growup_test.ok((select nascosta_io from public.persone where id = pp), 'B toglie una persona da Io');
  delete from public.passi where id = pq;
  perform growup_test.ok((select fase = 'contattato' from public.persone where id = pp), 'togliendo il piano la fase torna indietro');
  execute 'reset role';
  perform growup_test.ok((select count(*) from public.activities where partner_id = b) = att_prima + 2, 'togliendo il passo si toglie anche l''attività contata');
  perform growup_test.come(u2);  -- A, sponsor di B
  perform growup_test.ok((select count(*) from public.persone) = 0 and (select count(*) from public.passi) = 0, 'lo sponsor non vede i nomi della lista di B');
  perform growup_test.ok(growup_test.righe(format('update public.persone set nome = ''X'' where id = %L', pp)) = 0, 'lo sponsor non modifica la lista di B');
  perform growup_test.ok(growup_test.righe(format('update public.persone set nascosta_io = true where id = %L', pp)) = 0, 'lo sponsor non nasconde i nomi di B da Io');
  perform growup_test.deve_fallire(format('insert into public.passi (persona_id, tipo) values (%L, ''nota'')', pp), 'lo sponsor non segna passi sulla lista di B');
  perform growup_test.ok((public.numeri_persone(b)->>'totale')::int = 1 and (public.numeri_persone(b)->>'in_corso')::int = 1,
                         'lo sponsor vede solo i numeri della lista di B');
  perform growup_test.come(u1);  -- R, admin
  perform growup_test.ok((select count(*) from public.persone) = 0, 'neanche l''admin vede i nomi');
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.deve_fallire(format('select public.numeri_persone(%L)', b), 'un''altra linea non vede neanche i numeri');
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select count(*) from public.persone', 'chi non è entrato non legge la lista');
  perform growup_test.come(u3);
  delete from public.persone where id = pp;
  perform growup_test.ok((select count(*) from public.passi) = 0, 'cancellando un nome spariscono i suoi passi');
  execute 'reset role';
  perform growup_test.ok((select count(*) from public.activities where partner_id = b) = att_prima + 2, 'togliendo un nome i numeri già contati restano');

  -- ---- 022: il Target — inviti solo miei, il contatto chiede solo se il link è aperto ----
  perform growup_test.come(u3);  -- B
  insert into public.inviti_target (id, nome, scade) values ('ABC234', 'Contatto Prova', current_date + 14);
  perform growup_test.ok((select proprietario = b and risposte is null from public.inviti_target where id = 'ABC234'), 'B crea un invito Target');
  perform growup_test.come(null);
  perform growup_test.ok(public.invito_target_aperto('ABC234') = 'ok', 'il contatto vede che il link è aperto');
  perform growup_test.ok(public.invito_target_aperto('ZZZ999') = 'sconosciuto', 'un link inventato non esiste');
  perform growup_test.deve_fallire('select count(*) from public.inviti_target', 'chi non è entrato non legge gli inviti');
  perform growup_test.come(u2);  -- A, sponsor di B
  perform growup_test.ok((select count(*) from public.inviti_target) = 0, 'lo sponsor non vede gli inviti di B');
  perform growup_test.ok(growup_test.righe('update public.inviti_target set bloccato = true where id = ''ABC234''') = 0, 'lo sponsor non blocca i link di B');
  perform growup_test.come(u3);
  update public.inviti_target set risposte = '{0,0,1,0,2,1,0,2}', versione = '2026-09-14' where id = 'ABC234';
  perform growup_test.ok((select risposto_il is not null from public.inviti_target where id = 'ABC234'), 'le risposte si salvano con la data');
  perform growup_test.deve_fallire('update public.inviti_target set risposte = ''{0,0,3,0,2,1,0,2}'' where id = ''ABC234''', 'risposte fuori scala rifiutate');
  perform growup_test.ok(public.invito_target_aperto('ABC234') = 'usato', 'dopo le risposte il link si chiude');
  insert into public.persone (nome, invito_target_id) values ('Contatto Prova', 'ABC234') returning id into pp;
  update public.inviti_target set persona_id = pp where id = 'ABC234';
  perform growup_test.ok((select persona_id = pp from public.inviti_target where id = 'ABC234'), 'Metti in lista: la persona porta con sé il Target');
  update public.persone set invito_target_id = 'ABC234' where id = pp;
  perform growup_test.ok((select invito_target_id = 'ABC234' from public.persone where id = pp), 'dalla Lista: la persona si collega al suo invito Target');
  insert into public.inviti_target (id, nome) values ('DEF567', 'Altro');
  update public.inviti_target set bloccato = true where id = 'DEF567';
  perform growup_test.ok(public.invito_target_aperto('DEF567') = 'bloccato', 'un link bloccato non si apre');
  delete from public.persone where id = pp;
  delete from public.inviti_target;
  execute 'reset role';

  -- ---- 024: i Clienti — ordini e durate solo miei ----
  perform growup_test.come(u3);  -- B
  insert into public.persone (nome) values ('Cliente Prova') returning id into pp;
  insert into public.passi (persona_id, tipo, esito) values (pp, 'chiusura', 'cliente');
  update public.persone set compleanno = '03-15' where id = pp;
  perform growup_test.deve_fallire(format('update public.persone set compleanno = ''13-40'' where id = %L', pp), 'compleanno non valido rifiutato');
  insert into public.ordini (persona_id, data, modo) values (pp, current_date, 'io') returning id into pq;
  insert into public.righe_ordine (ordine_id, codice, nome, quantita, prezzo) values (pq, '110415', 'Prodotto prova', 2, 30.5);
  insert into public.durate (codice, giorni) values ('110415', 45);
  perform growup_test.ok((select proprietario = b from public.ordini where id = pq)
                         and (select proprietario = b from public.righe_ordine where ordine_id = pq), 'B segna un ordine del suo cliente');
  update public.ordini set pagato = current_date, consegnato = current_date where id = pq;
  update public.persone set codice_cliente = '7000000001' where id = pp;
  insert into public.ordini (persona_id, data, modo, numero_amway, importo, vp) values (pp, current_date - 30, 'sito', '170000001', 45.38, 20.05);
  perform growup_test.deve_fallire(format('insert into public.ordini (persona_id, numero_amway) values (%L, ''170000001'')', pp), 'lo stesso ordine Amway non si importa due volte');
  -- 026: l'ultimo ordine dall'elenco clienti (senza numero) prende numero, valore e VP quando arriva l'export degli ordini
  insert into public.ordini (persona_id, data, modo) values (pp, current_date - 60, 'sito') returning id into pq;
  update public.ordini set numero_amway = '170000002', importo = 30, vp = 12 where id = pq;
  perform growup_test.ok((select numero_amway = '170000002' from public.ordini where id = pq), 'B unisce l''ultimo ordine all''ordine Amway');
  perform growup_test.deve_fallire(format('update public.ordini set numero_amway = ''170000001'' where id = %L', pq), 'due ordini non possono avere lo stesso numero Amway');
  perform growup_test.come(u2);  -- A, sponsor di B
  perform growup_test.ok((select count(*) from public.ordini) = 0 and (select count(*) from public.righe_ordine) = 0
                         and (select count(*) from public.durate) = 0, 'lo sponsor non vede ordini e durate di B');
  perform growup_test.deve_fallire(format('insert into public.ordini (persona_id) values (%L)', pp), 'lo sponsor non segna ordini sui clienti di B');
  perform growup_test.deve_fallire(format('insert into public.righe_ordine (ordine_id, codice, nome) values (%L, ''1'', ''x'')', pq), 'né righe sugli ordini di B');
  perform growup_test.ok((public.numeri_persone(b)->>'clienti')::int = 1, 'lo sponsor vede quanti clienti ha B');
  perform growup_test.ok((public.numeri_persone(b)->>'clienti_mese')::int = 1 and (public.numeri_persone(b)->>'partner_mese')::int = 0,
                         '029: i sì del mese divisi in nuovi clienti e nuovi partner');
  update public.ordini set vp = 99, numero_amway = '170000009';
  perform growup_test.come(u3);
  perform growup_test.ok((select count(*) from public.ordini where vp = 99 or numero_amway = '170000009') = 0, 'lo sponsor non cambia gli ordini di B');
  delete from public.persone where id = pp;
  perform growup_test.ok((select count(*) from public.ordini) = 0 and (select count(*) from public.righe_ordine) = 0, 'togliendo il cliente spariscono i suoi ordini');
  delete from public.durate;
  execute 'reset role';

  -- ---- 027: da confermare, togli dalla struttura, blocco dell'app ----
  execute 'reset role';
  insert into auth.users (id, aud, role) values ('00000000-0000-0000-0000-0000000000d1', 'authenticated', 'authenticated'),
    ('00000000-0000-0000-0000-0000000000d2', 'authenticated', 'authenticated');
  perform growup_test.come('00000000-0000-0000-0000-0000000000d1');
  g := (public.entra_con_invito(growup_test.invito(a, 'Zeta Test', '2000077'))->'profilo'->>'id')::uuid;
  perform growup_test.ok(public.stato_accesso() is null, 'chi è appena entrato ha l''accesso');
  execute 'reset role';
  perform growup_test.come('00000000-0000-0000-0000-0000000000d2');
  h := (public.entra_con_invito(growup_test.invito(g, 'Ypsilon Test', '2000078'))->'profilo'->>'id')::uuid;
  perform growup_test.come(u2);  -- A, sponsor di Z
  perform growup_test.ok(exists (select 1 from public.in_attesa() where id = g and mio) and not exists (select 1 from public.accessi_struttura() where id = g),
                         '033: Z è in attesa della mappa (solo il nome per lo sponsor)');
  perform growup_test.deve_fallire(format('select public.togli_dalla_struttura(%L)', h), '033: l''upline non toglie Y (lo toglie solo il suo sponsor Z)');
  perform growup_test.deve_fallire('select public.salva_numeri_report(null, null, current_date, ''{}'')', 'nessuno conferma a mano dall''app');
  perform growup_test.come(u3);  -- B, di lato
  perform growup_test.deve_fallire(format('select public.togli_dalla_struttura(%L)', g), 'chi è di lato non toglie');
  perform growup_test.come('00000000-0000-0000-0000-0000000000d2');  -- Y, sotto Z
  perform growup_test.deve_fallire(format('select public.togli_dalla_struttura(%L)', g), 'chi sta sotto non toglie il suo sponsor');
  perform growup_test.come(u2);
  perform public.togli_dalla_struttura(g);
  execute 'reset role';
  perform growup_test.ok(not exists (select 1 from public.partners where id = g) and (select sponsor_id from public.partners where id = h) = a,
                         'lo sponsor toglie Z: chi aveva invitato passa sotto lo sponsor');
  perform growup_test.come('00000000-0000-0000-0000-0000000000d1');
  perform growup_test.ok(public.collega_profilo() is null and public.stato_accesso() = 'tolto', 'il telefono di Z: accesso tolto');
  perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', growup_test.invito(a, 'Zeta Test', '2000077')),
                                   'il codice tolto non rientra');
  perform growup_test.come(u2);
  perform growup_test.deve_fallire('select * from public.codici_tolti_elenco()', 'solo l''admin vede i codici tolti');
  perform growup_test.deve_fallire('select public.sblocca_codice(''2000077'')', 'solo l''admin sblocca un codice');
  perform growup_test.come(u1);  -- R admin
  perform growup_test.ok(exists (select 1 from public.codici_tolti_elenco() where codice_amway = '2000077'), 'l''admin vede il codice tolto');
  perform public.sblocca_codice('2000077');
  perform growup_test.come('00000000-0000-0000-0000-0000000000d1');
  g := (public.entra_con_invito(growup_test.invito(a, 'Zeta Test', '2000077'))->'profilo'->>'id')::uuid;
  perform growup_test.ok(g is not null, 'sbloccato il codice, Z rientra');
  -- confermato dal report: non si toglie più
  execute 'reset role';
  perform public.salva_numeri_report(a, g, current_date, '{}');
  perform growup_test.come(u2);
  perform growup_test.ok((select confermato_il is not null from public.accessi_struttura() where id = g), 'il report conferma Z');
  perform growup_test.deve_fallire(format('select public.togli_dalla_struttura(%L)', g), 'confermato: non si toglie più');
  perform growup_test.come(u1);
  perform public.togli_dalla_struttura(h);
  perform growup_test.ok(not exists (select 1 from public.partners where id = h), 'l''admin toglie chi è da confermare');
  perform growup_test.deve_fallire(format('select public.togli_dalla_struttura(%L)', r), 'nessuno toglie un admin');
  -- il blocco dell'app: solo admin
  perform growup_test.come(u2);
  perform growup_test.deve_fallire(format('select public.blocca_app(%L, true)', b), 'solo l''admin blocca');
  perform growup_test.come(u1);
  perform growup_test.deve_fallire(format('select public.blocca_app(%L, true)', r), 'l''admin non blocca sé stesso');
  perform public.blocca_app(b, true);
  perform growup_test.come(u3);  -- B bloccato
  perform growup_test.ok(public.collega_profilo() is null and public.stato_accesso() = 'bloccato', 'B bloccato: niente profilo, accesso sospeso');
  perform growup_test.ok((select count(*) from public.partners) = 0 and (select count(*) from public.activities) = 0, 'B bloccato non vede niente');
  perform growup_test.deve_fallire(format('insert into public.activities (partner_id, tipo) values (%L, ''contatto'')', b), 'B bloccato non scrive');
  perform growup_test.come(u2);  -- A, sponsor di B
  perform growup_test.ok((select bloccato_il is not null from public.accessi_struttura() where id = b), 'lo sponsor vede che B è bloccato');
  perform growup_test.come(u1);
  perform public.blocca_app(b, false);
  perform growup_test.come(u3);
  perform growup_test.ok((public.collega_profilo()->>'id')::uuid = b, 'sbloccato: B ritrova il suo profilo');
  execute 'reset role';

  -- ---- 028: il listino: lo leggono solo gli utenti dell'app, lo scrive solo l'admin ----
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select * from public.listino', 'anon non legge il listino');
  perform growup_test.come(u7);
  execute 'reset role';
  insert into auth.users (id, aud, role) values ('00000000-0000-0000-0000-0000000000e1', 'authenticated', 'authenticated');
  perform growup_test.come('00000000-0000-0000-0000-0000000000e1');
  perform growup_test.ok((select count(*) from public.listino) = 0, 'un telefono non collegato non legge il listino');
  perform growup_test.come(u1);  -- R admin
  insert into public.listino (codice, nome, formato, prezzo_cliente, prezzo_partner, vp) values ('900001', 'Prodotto prova', '1 pz', 10, 8.33, 3.5);
  update public.listino set prezzo_cliente = 11 where codice = '900001';
  -- come fa l'app: inserisci o aggiorna (upsert) su tutte le colonne
  insert into public.listino (codice, nome, formato, categoria, prezzo_cliente, prezzo_partner, vp, attivo)
  values ('900001', 'Prodotto prova', '1 pz', null, 11, 9.17, 3.6, true)
  on conflict (codice) do update set codice = excluded.codice, nome = excluded.nome, formato = excluded.formato, categoria = excluded.categoria,
    prezzo_cliente = excluded.prezzo_cliente, prezzo_partner = excluded.prezzo_partner, vp = excluded.vp, attivo = excluded.attivo;
  perform growup_test.ok((select vp from public.listino where codice = '900001') = 3.6, 'l''admin aggiorna il listino come fa l''app (upsert)');
  perform growup_test.ok((select prezzo_cliente from public.listino where codice = '900001') = 11, 'l''admin scrive il listino');
  perform growup_test.deve_fallire('delete from public.listino', 'il listino non si cancella (si mette non attivo)');
  perform growup_test.come(u2);  -- A
  perform growup_test.ok((select count(*) from public.listino where codice = '900001') = 1, 'chi usa l''app legge il listino');
  perform growup_test.deve_fallire($q$insert into public.listino (codice, nome) values ('900002', 'x')$q$, 'chi non è admin non aggiunge prodotti');
  update public.listino set prezzo_cliente = 0 where codice = '900001';
  perform growup_test.deve_fallire($q$insert into public.listino (codice, nome) values ('900001', 'x') on conflict (codice) do update set nome = excluded.nome$q$, 'chi non è admin non fa upsert sul listino');
  execute 'reset role';
  perform growup_test.ok((select prezzo_cliente from public.listino where codice = '900001') = 11, 'chi non è admin non cambia i prezzi');
  update public.partners set bloccato_il = now() where id = b;
  perform growup_test.come(u3);  -- B bloccato
  perform growup_test.ok((select count(*) from public.listino) = 0, 'chi è bloccato non legge il listino');
  execute 'reset role';
  update public.partners set bloccato_il = null where id = b;
  delete from public.listino where codice = '900001';

  -- ---- 030: le qualifiche oltre Argento e la prossima qualifica ----
  perform growup_test.come(u3);  -- B
  perform growup_test.deve_fallire($q$select public.imposta_prossima_qualifica('smeraldo')$q$, 'sotto Platino non si sceglie la prossima qualifica');
  perform public.modifica_partenza('platino');
  perform growup_test.deve_fallire($q$select public.imposta_prossima_qualifica('oro')$q$, 'la prossima qualifica deve stare sopra la propria');
  perform growup_test.ok(public.imposta_prossima_qualifica('smeraldo')->>'prossima_qualifica' = 'smeraldo', 'B (Platino) sceglie Smeraldo');
  perform growup_test.deve_fallire(format('update public.partners set prossima_qualifica = %L where id = %L', 'diamante', a),
                         'la prossima qualifica non si scrive direttamente (solo dalla funzione, solo la propria)');
  perform growup_test.come(u2);  -- A, sponsor di B
  perform growup_test.ok((select prossima_qualifica from public.prossime_qualifiche() where partner_id = b) = 'smeraldo', 'lo sponsor vede la prossima qualifica di B');
  perform growup_test.come(u1);  -- R, upline
  perform growup_test.ok((select prossima_qualifica from public.prossime_qualifiche() where partner_id = b) = 'smeraldo', 'l''upline la vede');
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.ok(not exists (select 1 from public.prossime_qualifiche() where partner_id = b), 'chi è in un''altra linea non la vede');
  perform growup_test.come(u3);  -- B scende a Oro: la prossima qualifica si toglie
  perform growup_test.ok(public.modifica_partenza('oro')->>'prossima_qualifica' is null, 'scendendo sotto Platino la prossima qualifica si toglie');
  perform public.modifica_partenza('path_to_bronze');
  execute 'reset role';

  -- ---- 031: i mesi da Argento, anche dai report dei mesi passati (solo numeri) ----
  mese_prec := (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '2 months')::date;
  perform growup_test.come(u2);  -- A
  perform growup_test.ok(public.salva_report_passato(mese_prec, '{"codice":"2000001","vpp":120,"vpg":10500,"percentuale":21,"linee":[]}',
    '[{"codice":"2000002","vpp":50,"vpg":300,"percentuale":9},{"codice":"2000003","vpg":900,"percentuale":12}]') = 2,
    'report passato: salvati i numeri miei e di chi vedo (C, in un''altra linea, no)');
  perform growup_test.ok((select percentuale from public.mesi_report(a) where mese = mese_prec) = 21, 'A legge il suo mese al 21%');
  perform growup_test.ok((select count(*) from public.mesi_report(b)) >= 1, 'A legge i mesi di B (sua downline)');
  perform growup_test.deve_fallire(format('select * from public.mesi_report(%L)', c), 'A non legge i mesi di C (altra linea)');
  perform growup_test.deve_fallire($q$select public.salva_report_passato(current_date, '{"codice":"2000001"}', '[]')$q$, 'il mese in corso non è un report passato');
  perform growup_test.deve_fallire(format($q$select public.salva_report_passato(%L, '{"codice":"1000000"}', '[]')$q$, mese_prec), 'il report di un altro non si salva');
  perform growup_test.come(u1);  -- R
  perform growup_test.ok(exists (select 1 from public.mesi_report(b) where mese = mese_prec), '033: i numeri importati da A li vede anche R (upline)');
  perform growup_test.come(null);
  perform growup_test.deve_fallire(format('select * from public.mesi_report(%L)', a), 'anon non legge i mesi');
  execute 'reset role';
  perform growup_test.ok((select sponsor_id from public.partners where id = b) = a, 'il report passato non sposta nessuno');
  delete from public.numeri_mese where mese = mese_prec;

  -- ---- 033: l'import della mappa aggiorna tutto il gruppo; vince il report più aggiornato ----
  perform growup_test.come(u1);  -- R, report di ieri: Fabio sotto B
  perform public.importa_mappa(current_date, now() - interval '1 day', '{"codice":"1000000","vpp":120,"vpg":470}',
    '[{"codice":"2000001","nome":"Anna","sponsor":"1000000"},{"codice":"2000002","nome":"Bruno","sponsor":"2000001"},
      {"codice":"3000002","nome":"Fabio","sponsor":"2000002","vpp":80,"vpg":500,"percentuale":3}]', '{}', '{}');
  execute 'reset role';
  perform growup_test.ok((select sponsor_id from public.partners where codice_amway = '3000002') = b, '033: il report più recente sposta Fabio sotto B');
  perform growup_test.come(u1);  -- R, un file dello stesso mese scaricato prima: 046, decide il mese, non la data del file
  perform growup_test.ok((public.importa_mappa(current_date, now() - interval '2 days', '{"codice":"1000000","vpp":100,"vpg":400}',
    '[{"codice":"3000002","nome":"Fabio","sponsor":"1000000","vpp":10,"vpg":300,"percentuale":3}]', '{}', '{}')->>'aggiornati')::int = 2,
    '046: una mappa dello stesso mese sostituisce sempre i numeri');
  execute 'reset role';
  perform growup_test.ok((select sponsor_id from public.partners where codice_amway = '3000002') = r
                         and (select vpg from public.numeri_mese where partner_id = (select id from public.partners where codice_amway = '3000002')
                                and mese = date_trunc('month', current_date)::date) = 300, '046: e sostituisce la struttura (Fabio sotto R)');
  perform growup_test.come(u1);  -- una mappa di un mese precedente non tocca la struttura: si salva solo come numeri
  perform growup_test.deve_fallire($q$select public.importa_mappa((current_date - interval '1 month')::date, now(), '{"codice":"1000000","vpp":1,"vpg":1}',
    '[{"codice":"3000002","nome":"Fabio","sponsor":"2000001","vpp":1,"vpg":1}]', '{}', '{}')$q$, '046: la mappa di un mese precedente non rifà la struttura');
  perform growup_test.deve_fallire($q$select public.importa_mappa((current_date + interval '1 month')::date, now(), '{"codice":"1000000","vpp":1,"vpg":1}',
    '[]', '{}', '{}')$q$, '046: una mappa di un mese futuro è rifiutata (bloccherebbe le mappe vere)');
  perform growup_test.deve_fallire($q$select public.importa_mappa((current_date - interval '30 months')::date, now(), '{"codice":"1000000","vpp":1,"vpg":1}',
    '[]', '{}', '{}')$q$, '046: una mappa più vecchia di 24 mesi è rifiutata');
  execute 'reset role';
  perform growup_test.ok((select mappa_mese from public.partners where id = r) = date_trunc('month', current_date)::date
                         and (select mappa_mese from public.partners where codice_amway = '3000002') = date_trunc('month', current_date)::date,
                         '046: il mese della mappa è segnato per chi importa e per le persone');
  perform growup_test.come(u1);  -- R rimette Fabio sotto B, come nel file più recente
  perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}',
    '[{"codice":"2000001","nome":"Anna","sponsor":"1000000"},{"codice":"2000002","nome":"Bruno","sponsor":"2000001"},
      {"codice":"3000002","nome":"Fabio","sponsor":"2000002","vpp":80,"vpg":500,"percentuale":3}]', '{}', '{}');
  execute 'reset role';
  perform growup_test.come(u3);  -- B importa adesso il suo report: lo vede tutta la sua upline
  perform public.importa_mappa(current_date, now(), '{"codice":"2000002","vpp":90,"vpg":1000}',
    '[{"codice":"3000002","nome":"Fabio","sponsor":"2000002","vpp":80,"vpg":777,"percentuale":6}]', '{}', '{}');
  perform growup_test.come(u5);  -- A, upline di B
  perform growup_test.ok((select vpg from public.numeri_mese where partner_id = (select id from public.partners where codice_amway = '3000002')
                           and mese = date_trunc('month', current_date)::date) = 777, '033: A vede i numeri importati da B (sotto di lei)');
  perform growup_test.ok((select vp_personali from public.riepilogo_mese(current_date) where partner_id = b) = 90,
                         '033: il VPP del report vince sugli ordini scritti nell''app');
  perform growup_test.come(u4);  -- C, altra linea: non vede
  perform growup_test.ok(not exists (select 1 from public.numeri_mese where partner_id = b), '033: un''altra linea non vede i numeri di B');
  execute 'reset role';

  -- ---- 063: i VP solo dalla mappa: un ordine o una rettifica non cambiano più calcola_mese ----
  perform growup_test.come(u3);  -- B: 90 personali e 1000 di gruppo dalla mappa
  select * into x from public.riepilogo_mese(current_date) where partner_id = b;
  perform growup_test.ok(x.vp_personali = 90 and x.vp_gruppo = 1000 and x.da_report, '063: B ha i VP della mappa (' || x.vp_personali || ')');
  execute 'reset role';
  update public.numeri_mese set dati_al = now() - interval '1 hour' where partner_id = b and mese = date_trunc('month', current_date)::date;
  -- ordini e rettifiche di prima della 063, scritti da B dopo il file della mappa: restano, ma non contano
  insert into public.activities (partner_id, tipo, vp, inserito_da) values (b, 'ordine', 60, b), (b, 'rettifica', 15, b);
  perform growup_test.ok((select vp_personali = 90 and vp_gruppo = 1000 from public.calcola_mese(current_date, b, b) where partner_id = b),
                         '063: un ordine o una rettifica non cambiano più calcola_mese (per me)');
  perform growup_test.ok((select vp_personali = 90 from public.calcola_mese(current_date, a, a) where partner_id = b)
                         and (select vp_gruppo from public.calcola_mese(current_date, a, a) where partner_id = a)
                             = (select vpg from public.numeri_mese where partner_id = a and mese = date_trunc('month', current_date)::date),
                         '063: né per lo sponsor e l''upline');
  pq := (select id from public.partners where codice_amway = '3000002');  -- Fabio, sotto B, non ha l'app
  insert into public.activities (partner_id, tipo, vp, inserito_da) values (pq, 'ordine', 25, b);
  perform growup_test.ok((select vp_personali from public.calcola_mese(current_date, r, r) where partner_id = pq) = 80,
                         '063: per chi non ha l''app contano solo i VP della mappa');
  perform growup_test.ok(not exists (select 1 from public.numeri_mese where partner_id = c and mese = date_trunc('month', current_date)::date)
                         and (select vp_personali is null and vp_gruppo is null and linee_attive is null and percentuale is null
                                from public.calcola_mese(current_date, r, r) where partner_id = c),
                         '063: senza la mappa del mese i VP non sono disponibili (null), mai uno zero');
  perform growup_test.ok(not exists (select 1 from public.calcola_mese(mese_prec, r, r) where vp_personali is not null)
                         and not exists (select 1 from public.numeri_mese where mese = mese_prec),
                         '063: un mese senza mappe: nessun numero');
  perform growup_test.come(u3);
  perform growup_test.ok((select vp_personali from public.riepilogo_mese(current_date) where partner_id = b) = 90,
                         '063: il riepilogo di B resta quello della mappa');
  perform growup_test.come(u5);  -- A, sponsor di B
  perform growup_test.ok(not exists (select 1 from public.activities where partner_id = b and tipo in ('ordine', 'rettifica')),
                         '034: lo sponsor non legge gli ordini vecchi di B');
  perform growup_test.ok(exists (select 1 from public.activities where partner_id = b and tipo = 'piano'), '034: lo sponsor legge ancora i piani di B');
  insert into public.persone (nome) values ('Persona di A') returning id into ca;
  execute 'reset role';
  update public.numeri_mese set dati_al = now() where partner_id = b and mese = date_trunc('month', current_date)::date;

  -- ---- 063: più bozze d'ordine, con un nome e un cliente; confermate vanno nello storico senza VP ----
  perform growup_test.come(u3);  -- B
  insert into public.persone (nome) values ('Cliente di B') returning id into cb;
  insert into public.ordini_personali (nome, persona_id) values ('Per il cliente', cb) returning id into pp;
  insert into public.righe_ordine_personale (ordine_id, codice, nome, quantita, vp, prezzo_partner, prezzo_cliente)
    values (pp, '1001', 'Prodotto uno', 2, 10.5, 20, 26), (pp, '1002', 'Prodotto due', 1, 4, 9, 12);
  insert into public.ordini_personali (nome) values ('Seconda') returning id into pq;
  perform growup_test.ok((select count(*) from public.ordini_personali where stato = 'bozza') = 2, '063: più bozze aperte insieme');
  perform growup_test.deve_fallire($q$insert into public.ordini_personali (nome) values (repeat('x', 61))$q$, '063: il nome della bozza al massimo 60 caratteri');
  perform growup_test.ok(growup_test.righe(format($q$update public.ordini_personali set nome = 'Rinominata' where id = %L$q$, pq)) = 1,
                         '063: la bozza si rinomina');
  perform growup_test.deve_fallire(format($q$insert into public.ordini_personali (persona_id) values (%L)$q$, ca),
                                   '063: una bozza non si collega alle persone di un altro');
  perform growup_test.deve_fallire(format($q$update public.ordini_personali set persona_id = %L where id = %L$q$, ca, pq),
                                   '063: neanche cambiandola');
  perform growup_test.deve_fallire(format($q$insert into public.ordini_personali (proprietario) values (%L)$q$, a), '034: la bozza è solo mia');
  perform growup_test.deve_fallire(format($q$update public.ordini_personali set stato = 'confermato' where id = %L$q$, pp),
                                   '034: la bozza si conferma solo dalla funzione');
  perform growup_test.come(u5);  -- A
  perform growup_test.ok(not exists (select 1 from public.ordini_personali) and not exists (select 1 from public.righe_ordine_personale),
                         '034: lo sponsor non vede le bozze di B');
  perform growup_test.deve_fallire(format('select public.conferma_ordine(%L, null)', pp), '034: A non conferma la bozza di B');
  perform growup_test.ok(growup_test.righe(format('delete from public.ordini_personali where id = %L', pp)) = 0, '034: A non toglie la bozza di B');
  perform growup_test.ok(growup_test.righe(format($q$update public.ordini_personali set nome = 'A' where id = %L$q$, pp)) = 0, '063: A non rinomina la bozza di B');
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select count(*) from public.ordini_personali', '034: anon non legge gli ordini');
  perform growup_test.deve_fallire(format('select public.conferma_ordine(%L, null)', pp), '034: anon non conferma');
  perform growup_test.come(u3);  -- B conferma la bozza del cliente
  att_prima := (select count(*) from public.activities where partner_id = b);
  perform growup_test.ok((public.conferma_ordine(pp, null)->>'vp')::numeric = 25, '063: confermando, il totale VP dei prodotti (solo da leggere)');
  perform growup_test.ok((select count(*) from public.activities where partner_id = b) = att_prima
                         and exists (select 1 from public.ordini_personali where id = pp and stato = 'confermato' and attivita_id is null
                                       and confermato_il is not null and data = current_date),
                         '063: l''ordine confermato va nello storico con la data, senza VP nel mese');
  perform growup_test.ok((select vp_personali from public.riepilogo_mese(current_date) where partner_id = b) = 90,
                         '063: dopo la conferma i VP restano quelli della mappa');
  oc := (select ordine_cliente_id from public.ordini_personali where id = pp);
  perform growup_test.ok(exists (select 1 from public.ordini where id = oc and persona_id = cb and modo = 'io' and vp = 25 and data = current_date)
                         and (select count(*) from public.righe_ordine where ordine_id = oc) = 2
                         and (select prezzo from public.righe_ordine where ordine_id = oc and codice = '1001') = 26,
                         '063: con un cliente, l''ordine entra anche nella sua scheda, con i prodotti');
  perform growup_test.deve_fallire(format('select public.conferma_ordine(%L, null)', pp), '034: un ordine si conferma una volta sola');
  perform growup_test.deve_fallire(format($q$insert into public.righe_ordine_personale (ordine_id, codice, nome) values (%L, '1003', 'Tre')$q$, pp),
                                   '034: un ordine confermato non si cambia');
  perform growup_test.ok(growup_test.righe(format('update public.righe_ordine_personale set quantita = 5 where ordine_id = %L', pp)) = 0,
                         '034: le righe di un ordine confermato restano come sono');
  perform growup_test.ok(growup_test.righe(format($q$update public.ordini_personali set nome = 'Dopo' where id = %L$q$, pp)) = 0,
                         '063: un ordine confermato non si rinomina');
  perform growup_test.deve_fallire(format('select public.conferma_ordine(%L, null)', pq), '034: una bozza vuota non si conferma');
  insert into public.righe_ordine_personale (ordine_id, codice, nome, quantita, vp) values (pq, '1001', 'Prodotto uno', 1, 10.5);
  perform growup_test.deve_fallire(format('select public.conferma_ordine(%L, %L)', pq, current_date + 1), '063: la data non può essere nel futuro');
  perform growup_test.ok((public.conferma_ordine(pq, current_date - 400)->>'data')::date = current_date - 400
                         and (select ordine_cliente_id is null from public.ordini_personali where id = pq),
                         '063: nessun limite di mese chiuso sulla data; senza cliente nessun ordine nella scheda');
  -- togliere un ordine dallo storico lo toglie anche dalla scheda del cliente
  perform growup_test.ok(growup_test.righe(format('delete from public.ordini where id = %L', oc)) = 1, '063: B toglie l''ordine dalla scheda del cliente');
  perform growup_test.ok(growup_test.righe(format('delete from public.ordini_personali where id = %L', pp)) = 1, '063: B toglie l''ordine dallo storico');
  perform growup_test.ok(not exists (select 1 from public.righe_ordine_personale where ordine_id = pp)
                         and not exists (select 1 from public.righe_ordine where ordine_id = oc),
                         '063: B toglie il suo ordine dallo storico e dalla scheda del cliente, con le righe');
  execute 'reset role';

  -- ---- 035: la Guida (tabella Stabilità e abitudini) ----
  execute 'reset role';
  insert into auth.users (id, aud, role) values ('00000000-0000-0000-0000-0000000000f7', 'authenticated', 'authenticated');
  perform growup_test.come(u5);  -- A: i suoi nuovi iscritti prima
  att_prima := (public.guida_conteggi(current_date)->>'personali')::int;
  k_a2 := growup_test.invito(a, 'Nuovo Guida', '8000001');
  perform growup_test.come('00000000-0000-0000-0000-0000000000f7');
  perform public.entra_con_invito(k_a2);
  perform growup_test.come(u5);
  perform growup_test.ok((public.guida_conteggi(current_date)->>'personali')::int = att_prima + 1, '035: chi entra con il link di A conta tra i suoi nuovi iscritti');
  -- 060: i nuovi in partenza di A (solo numeri) e la ×
  perform growup_test.ok((select count(*) from public.partenze() pz where pz.nome = 'Nuovo Guida' and pz.invitato_da_me and not pz.ha_perche and pz.nomi_lista = 0) = 1,
                         '060: A vede il suo nuovo in partenza, solo numeri');
  perform growup_test.ok((select pz.vp_dal_ingresso is null from public.partenze() pz where pz.nome = 'Nuovo Guida'),
                         '063: senza mappa il primo ordine del nuovo non c''è ancora');
  -- 064: il primo ordine confermato in attesa della mappa: lo sponsor sa solo sì/no, gli ordini restano privati
  select pz.id into pq from public.partenze() pz where pz.nome = 'Nuovo Guida';   -- A lo vede da qui (non è ancora nella sua struttura)
  perform growup_test.ok(not exists (select 1 from public.ordini_in_attesa()), '064: senza ordine confermato nessun nuovo in attesa');
  execute 'reset role';
  insert into public.ordini_personali (proprietario, stato, data, vp, confermato_il)
    select id, 'confermato', current_date, 60, now() from public.partners where codice_amway = '8000001';
  perform growup_test.come(u5);
  perform growup_test.ok((select count(*) from public.ordini_in_attesa() oa where oa.id = pq) = 1,
                         '064: A sa che il suo nuovo ha il primo ordine confermato in attesa della mappa');
  perform growup_test.ok((select count(*) from public.ordini_in_attesa(pq)) = 1,
                         '064: anche per la scheda del suo nuovo');
  perform growup_test.ok(not exists (select 1 from public.ordini_personali o where o.proprietario = pq),
                         '064: A non legge l''ordine del nuovo (né VP né prodotti)');
  perform growup_test.ok((select pg_get_function_result('public.ordini_in_attesa(uuid)'::regprocedure)) = 'TABLE(id uuid)',
                         '064: la funzione dà solo gli id');
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.ok(not exists (select 1 from public.ordini_in_attesa()), '064: un''altra linea non vede i nuovi in attesa di A');
  perform growup_test.deve_fallire(format('select * from public.ordini_in_attesa(%L)', pq),
                                   '064: un''altra linea non chiede del nuovo di A');
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select * from public.ordini_in_attesa()', '064: anon non chiede');
  perform growup_test.come(u5);
  execute 'reset role';
  insert into public.activities (partner_id, tipo, vp, inserito_da)
    select id, 'ordine', 70, id from public.partners where codice_amway = '8000001';   -- un ordine vecchio: non conta
  insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al)
    select id, date_trunc('month', current_date)::date, 30, 30, now() from public.partners where codice_amway = '8000001';
  perform growup_test.come(u5);
  perform growup_test.ok(not exists (select 1 from public.ordini_in_attesa()), '064: quando la mappa mostra il primo ordine non è più in attesa');
  perform growup_test.ok((select pz.vp_dal_ingresso from public.partenze() pz where pz.nome = 'Nuovo Guida') = 30,
                         '063: il primo ordine del nuovo dalla prima mappa che ne mostra (30 VP), non dagli ordini scritti');
  perform growup_test.ok((select not pz.altra_linea from public.partenze() pz where pz.nome = 'Nuovo Guida'),
                         '074: chi l''ha invitato ed è sopra di lui lo segue (non è «altra linea»)');
  insert into public.partenza_tolti (nuovo_id, fase) select pz.id, 2 from public.partenze() pz where pz.nome = 'Nuovo Guida';
  perform growup_test.ok((select count(*) from public.partenza_tolti) = 1, '060: A toglie il suo nuovo con la ×');
  select pz.id into pq from public.partenze() pz where pz.nome = 'Nuovo Guida';
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.ok(not exists (select 1 from public.partenze() pz where pz.nome = 'Nuovo Guida'), '060: un''altra linea non vede i nuovi di A');
  perform growup_test.ok(not exists (select 1 from public.partenza_tolti), '060: un''altra linea non vede le × di A');
  perform growup_test.deve_fallire(format('select * from public.partenze(%L)', pq),
                                   '060: un''altra linea non apre la partenza del nuovo di A');
  perform growup_test.deve_fallire(format($q$insert into public.partenza_tolti (nuovo_id, fase) values (%L, 1)$q$, a), '060: non si toglie chi non si vede');
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select * from public.partenze()', '060: anon non legge le partenze');
  perform growup_test.come(u5);
  execute 'reset role';
  update public.partners set sponsor_id = b where codice_amway = '8000001';  -- l'import lo sposta in profondità
  perform growup_test.come(u5);
  perform growup_test.ok((public.guida_conteggi(current_date)->>'personali')::int = att_prima + 1, '035: resta di A anche se va in profondità');
  perform growup_test.come(u3);  -- B non lo conta come suo
  -- 066: per B conta solo E (entrata con il suo invito quando era già nella mappa), non il nuovo di A spostato sotto di lui
  perform growup_test.ok((public.guida_conteggi(current_date)->>'personali')::int = 1, '035: per B non è un nuovo iscritto personale (conta solo E, 066)');
  -- nuovi nel gruppo (056): chi ha la data di ingresso della mappa nel mese, anche dal primo import, una volta sola
  execute 'reset role';
  update public.partners set primo_import_il = null where id = r;
  perform growup_test.come(u1);  -- R
  att_prima := (public.guida_conteggi(current_date)->>'nuovi_gruppo')::int;
  perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}',
    format('[{"codice":"8100001","nome":"Primo Import","sponsor":"2000001","vpp":250,"vpg":250,"ingresso":"%s"},'
           '{"codice":"8100003","nome":"Ingresso Vecchio","sponsor":"2000001","vpp":50,"vpg":50,"ingresso":"%s"}]',
           current_date, (date_trunc('month', current_date) - interval '1 month')::date)::jsonb, '{}', '{}');
  perform growup_test.ok((public.guida_conteggi(current_date)->>'nuovi_gruppo')::int = att_prima + 1,
                         '056: anche dal primo import conta chi ha la data di ingresso nel mese (non chi è entrato il mese prima)');
  perform growup_test.ok((public.guida_conteggi((date_trunc('month', current_date) - interval '1 month')::date)->>'nuovi_gruppo')::int >= 1,
                         '056: chi è entrato il mese prima conta nel suo mese');
  execute 'reset role';
  perform growup_test.ok((select primo_import_il from public.partners where id = r) is not null, '035: il primo import di R è segnato');
  update public.partners set primo_import_il = now() - interval '1 day' where id = r;
  perform growup_test.come(u1);
  pp := null;
  att_prima := (public.guida_conteggi(current_date)->>'oltre_200')::int;
  att_nuovi := (public.guida_conteggi(current_date)->>'nuovi_gruppo')::int;
  perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}',
    format('[{"codice":"8100001","nome":"Primo Import","sponsor":"2000001","vpp":260,"vpg":260,"ingresso":"%1$s"},'
           '{"codice":"8100002","nome":"Secondo Import","sponsor":"2000001","vpp":300,"vpg":300,"ingresso":"%1$s"}]', current_date)::jsonb, '{}', '{}');
  perform growup_test.ok((public.guida_conteggi(current_date)->>'nuovi_gruppo')::int = att_nuovi + 1,
                         '056: un secondo import nello stesso mese aggiunge solo il codice nuovo (chi c''era già non si conta due volte)');
  att_nuovi := (public.guida_conteggi(current_date)->>'nuovi_gruppo')::int;
  perform growup_test.ok((select count(*) from public.analisi_persona(r) a where a.mese = date_trunc('month', current_date)::date
                           and a.nuovi_gruppo = att_nuovi) = 1,
                         '056: l''Analisi conta i nuovi del mese come la tabella');
  perform growup_test.ok((public.guida_conteggi(current_date)->>'oltre_200')::int = att_prima + 1, '035: i codici del gruppo oltre 200 VP');
  perform growup_test.ok((public.guida_conteggi(current_date)->>'con_mappa')::boolean
                         and not (public.guida_conteggi((current_date - interval '5 years')::date)->>'con_mappa')::boolean,
                         '044: i conteggi dicono se per il mese c''è una mappa importata');
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.ok((public.guida_conteggi(current_date)->>'nuovi_gruppo')::int = 0, '035: un''altra linea non vede i nuovi codici di R');
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select public.guida_conteggi(current_date)', '035: anon non legge i conteggi');
  -- numeri scritti e abitudini: solo miei
  perform growup_test.come(u5);  -- A
  insert into public.numeri_cl21 (app_cl21, training_day, convention) values (9, 10, 12);
  insert into public.guida_obiettivi (chiave, a_settimana) values ('formazione', 5);
  insert into public.guida_fatti (chiave, giorno) values ('formazione', current_date);
  perform growup_test.deve_fallire($q$insert into public.guida_fatti (chiave, giorno) values ('formazione', current_date + 2)$q$, '035: non si spunta un giorno futuro');
  perform growup_test.deve_fallire(format($q$insert into public.numeri_cl21 (partner_id, app_cl21) values (%L, 1)$q$, b), '035: i numeri di B non li scrive A');
  perform growup_test.come(u1);  -- R, upline di A
  perform growup_test.ok(not exists (select 1 from public.numeri_cl21) and not exists (select 1 from public.guida_obiettivi)
                         and not exists (select 1 from public.guida_fatti), '035: l''upline non vede numeri e abitudini di A');
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select count(*) from public.guida_fatti', '035: anon non legge le abitudini');
  execute 'reset role';
  perform growup_test.deve_fallire('select public.partners_guida()', '035: la funzione del trigger non si chiama da fuori');

  -- ---- 036: Seguimi giorno per giorno: i numeri all'upline solo se il partner lo sceglie ----
  perform growup_test.come(u3);  -- B attiva il Seguimi, senza condividere
  insert into public.seguimi (attivo, condividi) values (true, false);
  insert into public.seguimi_giorni (giorno, azioni, proposte, fatte, per_tipo)
    values (current_date, '[{"tipo":"contatto","id":"x"}]', 5, 3, '{"contatti":2,"crescita":1}');
  perform growup_test.deve_fallire($q$insert into public.seguimi_giorni (giorno, proposte, fatte) values (current_date + 1, 1, 0)$q$, '036: non si scrive un giorno futuro');
  perform growup_test.come(u5);  -- A, sponsor di B
  perform growup_test.ok(not exists (select 1 from public.seguimi) and not exists (select 1 from public.seguimi_giorni), '036: lo sponsor non legge le tabelle del Seguimi di B');
  perform growup_test.ok(not exists (select 1 from public.seguimi_di(b)), '036: senza condividere lo sponsor non vede niente');
  perform growup_test.come(u3);
  update public.seguimi set condividi = true;
  perform growup_test.come(u5);
  select * into x from public.seguimi_di(b);
  perform growup_test.ok(x.proposte = 5 and x.fatte = 3 and (x.per_tipo->>'contatti')::int = 2, '036: condividendo, lo sponsor vede solo i numeri');
  perform growup_test.come(u1);  -- R, upline
  perform growup_test.ok(exists (select 1 from public.seguimi_di(b)), '036: anche l''upline vede i numeri');
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.ok(not exists (select 1 from public.seguimi_di(b)), '036: un''altra linea non vede niente');
  perform growup_test.come(u3);
  update public.seguimi set attivo = false;
  perform growup_test.come(u5);
  perform growup_test.ok(not exists (select 1 from public.seguimi_di(b)), '036: Seguimi spento: lo sponsor non vede niente');
  perform growup_test.deve_fallire(format($q$insert into public.seguimi (partner_id, attivo) values (%L, true)$q$, b), '036: A non attiva il Seguimi di B');
  perform growup_test.come(null);
  perform growup_test.deve_fallire(format('select * from public.seguimi_di(%L)', b), '036: anon non legge');
  execute 'reset role';

  -- ---- 037: Analisi della persona e un solo interruttore per condividere ----
  perform growup_test.come(u5);  -- A, sponsor di B
  perform growup_test.ok((select count(*) from public.analisi_persona(b))
                         = (select count(*) from generate_series(public.inizio_py(current_date), date_trunc('month', current_date)::date, interval '1 month')),
                         '037: lo sponsor apre l''analisi di B: un rigo per mese dell''anno fiscale');
  perform growup_test.ok((select vpg from public.analisi_persona(b) where mese = date_trunc('month', current_date)::date) = 1000,
                         '037: l''analisi usa i numeri ufficiali del report');
  perform growup_test.come(u3);  -- B, la sua
  perform growup_test.ok(exists (select 1 from public.analisi_persona(b)), '037: B apre la sua analisi');
  perform growup_test.come(u4);  -- C, altra linea
  perform growup_test.deve_fallire(format('select * from public.analisi_persona(%L)', b), '037: un''altra linea non apre l''analisi di B');
  perform growup_test.come(null);
  perform growup_test.deve_fallire(format('select * from public.analisi_persona(%L)', b), '037: anon non apre analisi');
  perform growup_test.come(u3);  -- B condivide: con l'interruttore spento l'upline non vede numeri scritti e abitudini
  update public.seguimi set condividi = false;
  insert into public.numeri_cl21 (app_cl21, training_day, convention) values (4, 5, 6);
  perform growup_test.come(u5);
  perform growup_test.ok(public.dati_condivisi(b) is null, '037: senza condividere lo sponsor non vede i numeri scritti di B');
  perform growup_test.come(u3);
  update public.seguimi set condividi = true;
  perform growup_test.come(u5);
  perform growup_test.ok((public.dati_condivisi(b)->'cl21'->>'app_cl21')::int = 4, '037: condividendo, lo sponsor vede i numeri scritti di B');
  perform growup_test.come(u4);
  perform growup_test.ok(public.dati_condivisi(b) is null, '037: un''altra linea non vede i dati condivisi di B');
  perform growup_test.come(null);
  perform growup_test.deve_fallire(format('select public.dati_condivisi(%L)', b), '037: anon non legge i dati condivisi');
  execute 'reset role';

  -- ---- 038: il mese da Argento con una sola linea al 21% (servono 4.000 VP rimanenti) ----
  declare
    m38 date := (date_trunc('month', current_date) - interval '2 months')::date;
    x38 uuid := (select id from public.partners where codice_amway = '3000002');
  begin
    delete from public.numeri_mese where mese = m38 and partner_id in (b, x38);
    insert into public.numeri_mese (partner_id, mese, vpg, percentuale, dati_al)
      values (x38, m38, 9000, 21, now());
    insert into public.numeri_mese (partner_id, mese, vpg, percentuale, linee, dati_al)
      values (b, m38, 12000, 21, '[{"codice":"3000002","vpg":9000}]', now());
    perform growup_test.come(u5);  -- A, sponsor di B
    perform growup_test.ok((select not argento from public.mesi_qualifica(b) where mese = m38),
                           '038: 21% con una linea al 21% e 3.000 VP rimanenti: non è un mese da Argento');
    execute 'reset role';
    update public.numeri_mese set linee = '[{"codice":"3000002","vpg":7000}]' where partner_id = b and mese = m38;
    perform growup_test.come(u5);
    perform growup_test.ok((select argento from public.mesi_qualifica(b) where mese = m38),
                           '038: con 5.000 VP rimanenti il mese è da Argento');
    perform growup_test.come(u4);  -- C, altra linea
    perform growup_test.deve_fallire(format('select * from public.mesi_qualifica(%L)', b), '038: un''altra linea non legge i mesi di B');
    perform growup_test.come(null);
    perform growup_test.deve_fallire(format('select * from public.mesi_qualifica(%L)', b), '038: anon non legge');
    execute 'reset role';
    delete from public.numeri_mese where mese = m38 and partner_id in (b, x38);
  end;

  -- ---- 039: notifiche (telefoni e numeri solo propri; cosa inviare solo per il server) ----
  declare
    oggi39 date := (now() at time zone 'Europe/Rome')::date;
    alle  timestamptz := (oggi39 + time '08:31') at time zone 'Europe/Rome';
    corpo39 text; fuori39 int; dopo39 int;
  begin
    perform growup_test.come(u3);  -- B
    insert into public.notifiche_telefoni (endpoint, p256dh, auth) values ('https://fcm.googleapis.com/fcm/send/prova-b1', 'chiaveB', 'authB');
    insert into public.notifiche_previste (giorno, persone, clienti) values (oggi39, 3, 1);
    perform growup_test.ok((select count(*) from public.notifiche_telefoni) = 1, '039: B vede il suo telefono');
    perform growup_test.deve_fallire(format($q$insert into public.notifiche_previste (giorno, persone) values (%L, 1)$q$, oggi39 + 60),
                                     '039: niente numeri oltre un mese');
    perform growup_test.deve_fallire($q$select * from public.notifiche_inviate$q$, '039: gli invii non si leggono');
    perform growup_test.deve_fallire($q$select * from public.notifiche_chiavi$q$, '039: le chiavi non si leggono');
    perform growup_test.deve_fallire(format('select * from public.notifiche_da_inviare(%L)', alle), '039: cosa inviare: solo il server');
    perform growup_test.ok(public.chiave_pubblica_notifiche() is null, '039: la chiave pubblica si legge (vuota finché non c''è)');
    perform growup_test.come(u4);  -- C, altra linea
    perform growup_test.ok(not exists (select 1 from public.notifiche_telefoni) and not exists (select 1 from public.notifiche_previste),
                           '039: C non vede telefoni e numeri di B');
    perform growup_test.deve_fallire(format($q$insert into public.notifiche_telefoni (partner_id, endpoint, p256dh, auth)
                                     values (%L, 'https://fcm.googleapis.com/fcm/send/prova-x', 'k', 'a')$q$, b), '039: C non iscrive un telefono a nome di B');
    perform growup_test.come(null);
    perform growup_test.deve_fallire($q$select * from public.notifiche_telefoni$q$, '039: anon non legge i telefoni');
    execute 'reset role';
    execute 'set local role service_role';
    corpo39 := (select corpo from public.notifiche_da_inviare(alle) where partner_id = b and chiave like 'mattino-%');
    fuori39 := (select count(*) from public.notifiche_da_inviare(alle + interval '2 hours') where chiave like 'mattino-%');
    perform public.notifiche_segna(b, 'mattino-' || oggi39);
    dopo39 := (select count(*) from public.notifiche_da_inviare(alle) where partner_id = b and chiave like 'mattino-%');
    execute 'reset role';
    perform growup_test.ok(corpo39 like '3 persone da risentire · 1 cliente da sentire%', '039: alle 8:30 il riepilogo di B, senza nomi');
    perform growup_test.ok(fuori39 = 0, '039: fuori dalle 8:30 niente riepilogo');
    perform growup_test.ok(dopo39 = 0, '039: il riepilogo non si manda due volte');
    -- 075: nei primi giorni del mese nessuna frase sulla chiusura del mese; il Seguimi resta
    declare
      g74 date := (date_trunc('month', oggi39) + interval '2 days')::date;
      alle74 timestamptz := (g74 + time '08:31') at time zone 'Europe/Rome';
      c74 text;
    begin
      delete from public.notifiche_inviate where partner_id = b;
      insert into public.notifiche_previste (partner_id, giorno, seguimi) values (b, g74, true)
        on conflict (partner_id, giorno) do update set seguimi = true;
      execute 'set local role service_role';
      c74 := (select corpo from public.notifiche_da_inviare(alle74) where partner_id = b and chiave like 'mattino-%');
      execute 'reset role';
      perform growup_test.ok(c74 like '%le azioni del Seguimi sono pronte%' and c74 not like '%si chiude%' and c74 not like '%chiusura%',
                             '075: il 3 del mese «Growup · oggi» con il Seguimi e senza la chiusura del mese (' || coalesce(c74, 'niente') || ')');
      perform growup_test.ok(c74 not like '%report mappe%'
                             and (select prosrc from pg_proc where oid = 'public.notifiche_da_inviare(timestamptz)'::regprocedure) !~ 'report mappe',
                             '077: nella notifica del mattino nessun promemoria di import');
      delete from public.notifiche_previste where partner_id = b and giorno = g74 and giorno <> oggi39;
    end;
    -- 063: «mancano X VP» negli ultimi giorni del mese, dalla mappa del mese (con la sua data), mai dai numeri del telefono
    declare
      fine63 date := (date_trunc('month', oggi39) + interval '1 month - 2 days')::date;
      alle63 timestamptz := (fine63 + time '08:31') at time zone 'Europe/Rome';
      mesi63 text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
      del63 date;
      prima63 numeric := (select vp_mancanti from public.notifiche_previste where partner_id = b and giorno = fine63);
    begin
      insert into public.monthly_goals (partner_id, mese, obiettivo_vp) values (b, date_trunc('month', oggi39)::date, 150)
        on conflict (partner_id, mese) do update set obiettivo_vp = 150;
      -- il penultimo giorno del mese fine63 è oggi39 e la riga di B c'è già: si aggiorna e alla fine si rimette com'era
      insert into public.notifiche_previste (partner_id, giorno, vp_mancanti) values (b, fine63, 999)
        on conflict (partner_id, giorno) do update set vp_mancanti = 999;
      del63 := (select (dati_al at time zone 'Europe/Rome')::date from public.numeri_mese where partner_id = b and mese = date_trunc('month', oggi39)::date);
      execute 'set local role service_role';
      corpo39 := (select corpo from public.notifiche_da_inviare(alle63) where partner_id = b and chiave like 'mattino-%');
      execute 'reset role';
      perform growup_test.ok(corpo39 like '%mancano 60 VP al tuo obiettivo (mappa '
                               || case extract(day from del63)::int when 1 then 'del 1°' when 8 then 'dell''8' when 11 then 'dell''11'
                                       else 'del ' || extract(day from del63)::int end
                               || ' ' || mesi63[extract(month from del63)::int] || ')%' and corpo39 not like '%999%',
                             '063: «mancano X VP» dalla mappa del mese con la sua data (' || coalesce(corpo39, 'niente') || ')');
      update public.numeri_mese set mese = mese - interval '1 year' where partner_id = b and mese = date_trunc('month', oggi39)::date;
      execute 'set local role service_role';
      corpo39 := (select corpo from public.notifiche_da_inviare(alle63) where partner_id = b and chiave like 'mattino-%');
      execute 'reset role';
      perform growup_test.ok(coalesce(corpo39, '') not like '%VP%', '063: senza la mappa del mese niente «mancano X VP»');
      update public.numeri_mese set mese = mese + interval '1 year' where partner_id = b and mese = (date_trunc('month', oggi39) - interval '1 year')::date;
      if prima63 is null then
        delete from public.notifiche_previste where partner_id = b and giorno = fine63;
      else
        update public.notifiche_previste set vp_mancanti = prima63 where partner_id = b and giorno = fine63;
      end if;
    end;
    delete from public.notifiche_telefoni; delete from public.notifiche_previste; delete from public.notifiche_inviate;
  end;

  -- ---- 040: l'ora del prossimo passo e l'avviso 30 minuti prima (senza nomi) ----
  declare
    oggi40 date := (now() at time zone 'Europe/Rome')::date;
    alle10 timestamptz := (oggi40 + time '10:00') at time zone 'Europe/Rome';
    pp uuid; t40 text; c40 text; u40 text; n_prima int; n_dopo int; n_ancora int; c41 text;
  begin
    perform growup_test.come(u3);  -- B
    insert into public.notifiche_telefoni (endpoint, p256dh, auth) values ('https://fcm.googleapis.com/fcm/send/prova-b40', 'chiaveB', 'authB');
    insert into public.persone (nome, prossima_data, prossima_ora) values ('Nome Segreto', oggi40, time '10:30') returning id into pp;
    perform growup_test.ok((select prossima_ora from public.persone where id = pp) = time '10:30', '040: B salva l''ora del prossimo passo');
    perform growup_test.come(u4);  -- C
    perform growup_test.ok(not exists (select 1 from public.persone where id = pp), '040: C non vede la persona di B');
    -- 058: la fonte del nome solo con i valori ammessi
    perform growup_test.come(u3);  -- B
    update public.persone set fonte = 'dal_vivo' where id = pp;
    perform growup_test.ok((select fonte from public.persone where id = pp) = 'dal_vivo', '058: B segna la fonte del suo nome');
    perform growup_test.deve_fallire(format($q$update public.persone set fonte = 'instagram' where id = %L$q$, pp), '058: fonte solo tra Conoscenza, Dal vivo, Social');
    -- 058: il punto con l'upline lo scrive solo il partner stesso
    update public.partners set punto_upline = oggi40 + 2 where id = b;
    perform growup_test.ok((select punto_upline from public.partners where id = b) = oggi40 + 2, '058: B fissa il suo punto con l''upline');
    update public.partners set punto_upline_fatto = oggi40 where id = b;
    perform growup_test.ok((select punto_upline_fatto from public.partners where id = b) = oggi40, '058: B segna il punto fatto');
    perform growup_test.come(u1);  -- R, upline di B: legge ma non scrive
    update public.partners set punto_upline = null, punto_upline_fatto = null where id = b;
    perform growup_test.come(u4);  -- C, altra linea
    update public.partners set punto_upline = null where id = b;
    execute 'reset role';
    perform growup_test.ok((select punto_upline = oggi40 + 2 and punto_upline_fatto = oggi40 from public.partners where id = b),
                           '058: né l''upline né un''altra linea cambiano il punto di B');
    -- 059: il primo incontro con lo sponsor e la partenza completata, solo sulla propria riga
    perform growup_test.come(u3);  -- B
    update public.partners set incontro_sponsor = oggi40 + 1, partenza_completata_il = now() where id = b;
    perform growup_test.ok((select incontro_sponsor = oggi40 + 1 and partenza_completata_il is not null from public.partners where id = b),
                           '059: B fissa il primo incontro e completa la partenza');
    perform growup_test.come(u1);  -- R, upline: legge ma non scrive
    perform growup_test.ok((select incontro_sponsor from public.partners where id = b) = oggi40 + 1, '059: lo sponsor vede il giorno del primo incontro');
    update public.partners set partenza_completata_il = null where id = b;
    execute 'reset role';
    perform growup_test.ok((select partenza_completata_il is not null from public.partners where id = b), '059: lo sponsor non cambia la partenza di B');
    perform growup_test.come(u3);
    perform growup_test.come(u3);
    -- 057: l'agenda (per cosa, come) solo con i valori ammessi e solo sulle proprie persone
    perform growup_test.come(u3);  -- B
    update public.persone set prossima_per = 'fissare_piano', prossima_come = 'whatsapp' where id = pp;
    perform growup_test.ok((select prossima_per = 'fissare_piano' and prossima_come = 'whatsapp' from public.persone where id = pp),
                           '057: B mette in agenda per cosa e come');
    perform growup_test.deve_fallire(format($q$update public.persone set prossima_per = 'qualcosa' where id = %L$q$, pp), '057: per cosa solo tra i valori ammessi');
    perform growup_test.deve_fallire(format($q$update public.persone set prossima_come = 'piccione' where id = %L$q$, pp), '057: come solo tra i valori ammessi');
    perform growup_test.come(u4);  -- C
    update public.persone set prossima_per = 'altro' where id = pp;
    execute 'reset role';
    perform growup_test.ok((select prossima_per from public.persone where id = pp) = 'fissare_piano', '057: C non cambia l''agenda di B');
    perform growup_test.come(u4);
    execute 'reset role';
    -- 069: un appuntamento salvato prima della 069 non ha la data di salvataggio (qui si simula, per l'avviso delle 10:00)
    update public.persone set prossima_avviso_dal = null where id = pp;
    execute 'set local role service_role';
    select titolo, corpo, url into t40, c40, u40 from public.notifiche_da_inviare(alle10) where chiave like 'passo-%';
    n_prima := (select count(*) from public.notifiche_da_inviare(alle10 - interval '15 minutes') where chiave like 'passo-%');
    n_dopo := (select count(*) from public.notifiche_da_inviare(alle10 + interval '15 minutes') where chiave like 'passo-%');
    perform public.notifiche_segna(b, 'passo-' || pp || '-' || oggi40 || '-10:30');
    n_ancora := (select count(*) from public.notifiche_da_inviare(alle10) where chiave like 'passo-%');
    execute 'reset role';
    update public.persone set esito = 'cliente' where id = pp;
    delete from public.notifiche_inviate where chiave like 'passo-%';
    execute 'set local role service_role';
    c41 := (select corpo from public.notifiche_da_inviare(alle10) where chiave like 'passo-%');
    execute 'reset role';
    perform growup_test.ok(t40 = 'Growup · alle 10:30' and c40 like 'Hai un passo da fare con una persona della tua Lista%'
                           and u40 = './?apri=contatto&id=' || pp and position('Segreto' in c40) = 0, '040: alle 10:00 l''avviso delle 10:30, senza nome');
    perform growup_test.ok(n_prima = 0 and n_dopo = 0, '040: né 15 minuti prima né 15 minuti dopo l''orario dell''avviso');
    perform growup_test.ok(n_ancora = 0, '040: l''avviso non si manda due volte');
    perform growup_test.ok(c41 like 'Hai un passo da fare con un tuo cliente%', '040: per un cliente «con un tuo cliente»');
    delete from public.persone where id = pp; delete from public.notifiche_telefoni; delete from public.notifiche_inviate;
  end;

  -- ---- 069: gli avvisi degli appuntamenti con l'ora (Avvisami, il doppio avviso del piano, l'incontro con lo sponsor) ----
  declare
    oggi69 date := (now() at time zone 'Europe/Rome')::date;
    d69 date := oggi69 + 8;             -- il giorno dell'appuntamento: anche l'avviso di 7 giorni prima è nel futuro
    p69 uuid; q69 uuid; z69 uuid; scelta int; alle69 timestamp; n_giusto int; n_prima int; n_dopo5 int; n_dopo6 int;
    t69 text; c69 text; u69 text; k69 text;
    al timestamptz;   -- un orario italiano come timestamptz
  begin
    perform growup_test.come(u3);  -- B
    insert into public.notifiche_telefoni (endpoint, p256dh, auth) values ('https://fcm.googleapis.com/fcm/send/prova-b69', 'chiaveB', 'authB');
    insert into public.persone (nome, prossima_data, prossima_ora, prossima_per, prossima_avviso)
      values ('Nome Segreto', d69, time '10:00', 'followup', 30) returning id into p69;
    perform growup_test.ok((select prossima_avviso = 30 and not prossima_giorno_prima and prossima_avviso_dal is not null
                              from public.persone where id = p69), '069: B salva l''avviso con l''appuntamento (con la data di salvataggio)');
    perform growup_test.deve_fallire(format($q$update public.persone set prossima_avviso_dal = now() - interval '1 year' where id = %L$q$, p69),
                                     '069: la data di salvataggio non si scrive dal telefono');
    perform growup_test.deve_fallire(format($q$update public.persone set prossima_avviso = 10081 where id = %L$q$, p69), '069: al massimo 7 giorni prima');
    perform growup_test.deve_fallire(format($q$update public.persone set prossima_avviso = -2 where id = %L$q$, p69), '069: niente valori strani');
    perform growup_test.come(u4);  -- C, altra linea
    update public.persone set prossima_avviso = 0, prossima_giorno_prima = true where id = p69;
    perform growup_test.ok(not exists (select 1 from public.persone where id = p69), '069: C non vede l''appuntamento di B');
    execute 'reset role';
    perform growup_test.ok((select prossima_avviso = 30 and not prossima_giorno_prima from public.persone where id = p69), '069: C non cambia l''avviso di B');

    -- ogni scelta: l'avviso parte all'orario giusto, non un minuto prima, fino a 5 minuti dopo, non 6 minuti dopo
    foreach scelta in array array[0, 5, 15, 30, 60, 120, 1440, 4320, 10080] loop
      update public.persone set prossima_avviso = scelta where id = p69;
      delete from public.notifiche_inviate;
      alle69 := (d69 + time '10:00') - make_interval(mins => scelta);
      al := alle69 at time zone 'Europe/Rome';
      execute 'set local role service_role';
      n_giusto := (select count(*) from public.notifiche_da_inviare(al) where chiave like 'passo-' || p69 || '%');
      n_prima := (select count(*) from public.notifiche_da_inviare(al - interval '1 minute') where chiave like 'passo-' || p69 || '%');
      n_dopo5 := (select count(*) from public.notifiche_da_inviare(al + interval '5 minutes') where chiave like 'passo-' || p69 || '%');
      n_dopo6 := (select count(*) from public.notifiche_da_inviare(al + interval '6 minutes') where chiave like 'passo-' || p69 || '%');
      select chiave into k69 from public.notifiche_da_inviare(al) where chiave like 'passo-' || p69 || '%';
      perform public.notifiche_segna(b, k69);
      n_dopo5 := n_dopo5 + 10 * (select count(*) from public.notifiche_da_inviare(al + interval '5 minutes') where chiave like 'passo-' || p69 || '%');
      execute 'reset role';
      perform growup_test.ok(n_giusto = 1 and n_prima = 0 and n_dopo5 = 1 and n_dopo6 = 0,
        format('069: avviso %s minuti prima: parte alle %s, non prima, al massimo 5 minuti dopo, una volta sola (%s/%s/%s/%s)',
               scelta, to_char(alle69, 'DD/MM HH24:MI'), n_giusto, n_prima, n_dopo5, n_dopo6));
    end loop;
    -- i testi: senza nomi, «È l'ora del tuo appuntamento» all'ora, il giorno nel titolo
    update public.persone set prossima_avviso = 0 where id = p69;
    delete from public.notifiche_inviate;
    execute 'set local role service_role';
    select titolo, corpo, url into t69, c69, u69 from public.notifiche_da_inviare((d69 + time '10:00') at time zone 'Europe/Rome')
     where chiave like 'passo-' || p69 || '%';
    execute 'reset role';
    perform growup_test.ok(t69 = 'Growup · alle 10:00' and c69 like 'È l''ora del tuo appuntamento%' and u69 = './?apri=contatto&id=' || p69
                           and position('Segreto' in t69 || c69 || u69) = 0, '069: all''ora «È l''ora del tuo appuntamento», senza nome (' || coalesce(c69, 'niente') || ')');
    update public.persone set prossima_avviso = 1440 where id = p69;
    execute 'set local role service_role';
    select titolo, corpo into t69, c69 from public.notifiche_da_inviare((d69 - 1 + time '10:00') at time zone 'Europe/Rome')
     where chiave like 'passo-' || p69 || '%';
    execute 'reset role';
    perform growup_test.ok(t69 = 'Growup · domani alle 10:00' and c69 like 'Hai un passo da fare con una persona della tua Lista%',
                           '069: il giorno prima «domani alle 10:00» (' || coalesce(t69, 'niente') || ')');
    -- nessun avviso
    update public.persone set prossima_avviso = -1 where id = p69;
    delete from public.notifiche_inviate;
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare(al) where chiave like '%' || p69 || '%')
              + (select count(*) from public.notifiche_da_inviare((d69 + time '10:00') at time zone 'Europe/Rome') where chiave like '%' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 0, '069: «Nessun avviso»: nessuna notifica');

    -- il doppio avviso solo per il piano: il giorno prima alla stessa ora, una volta sola
    update public.persone set prossima_avviso = 30, prossima_per = 'piano', prossima_giorno_prima = true where id = p69;
    delete from public.notifiche_inviate;
    al := (d69 - 1 + time '10:00') at time zone 'Europe/Rome';
    execute 'set local role service_role';
    select titolo, corpo, url, chiave into t69, c69, u69, k69 from public.notifiche_da_inviare(al) where chiave like '%' || p69 || '%';
    n_giusto := (select count(*) from public.notifiche_da_inviare(al) where chiave like '%' || p69 || '%');
    perform public.notifiche_segna(b, k69);
    n_dopo5 := (select count(*) from public.notifiche_da_inviare(al + interval '4 minutes') where chiave like '%' || p69 || '%');
    n_prima := (select count(*) from public.notifiche_da_inviare((d69 + time '09:30') at time zone 'Europe/Rome') where chiave like 'passo-' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 1 and k69 like 'piano-ieri-%' and t69 = 'Growup · domani alle 10:00'
                           and c69 = 'Domani hai un piano: conferma l''appuntamento.' and u69 = './?apri=contatto&id=' || p69,
                           '069: piano: il giorno prima alla stessa ora «Domani hai un piano: conferma l''appuntamento.» (' || coalesce(c69, 'niente') || ')');
    perform growup_test.ok(n_dopo5 = 0 and n_prima = 1, '069: piano: il secondo avviso una volta sola, e il giorno dopo l''avviso scelto (30 minuti prima)');
    -- non per gli altri tipi
    update public.persone set prossima_per = 'followup' where id = p69;
    delete from public.notifiche_inviate;
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare(al) where chiave like '%' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 0, '069: il secondo avviso solo per il piano (follow-up: niente il giorno prima)');
    -- interruttore spento
    update public.persone set prossima_per = 'piano', prossima_giorno_prima = false where id = p69;
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare(al) where chiave like '%' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 0, '069: piano con «Avvisami anche il giorno prima» spento: niente il giorno prima');
    -- avviso scelto «Il giorno prima»: uno solo
    update public.persone set prossima_giorno_prima = true, prossima_avviso = 1440 where id = p69;
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare(al) where chiave like '%' || p69 || '%');
    k69 := (select chiave from public.notifiche_da_inviare(al) where chiave like '%' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 1 and k69 like 'passo-%', '069: avviso «Il giorno prima» su un piano: una notifica sola');
    -- già passato quando si salva: non parte (il secondo avviso e l'avviso scelto)
    update public.persone set prossima_avviso = 30 where id = p69;
    update public.persone set prossima_avviso_dal = al + interval '1 minute' where id = p69;
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare(al + interval '2 minutes') where chiave like '%' || p69 || '%');
    n_prima := (select count(*) from public.notifiche_da_inviare((d69 + time '09:30') at time zone 'Europe/Rome') where chiave like '%' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 0 and n_prima = 1, '069: salvato dopo l''orario del giorno prima: il secondo avviso non parte, l''avviso scelto sì');
    update public.persone set prossima_avviso_dal = (d69 + time '09:31') at time zone 'Europe/Rome' where id = p69;
    execute 'set local role service_role';
    n_prima := (select count(*) from public.notifiche_da_inviare((d69 + time '09:32') at time zone 'Europe/Rome') where chiave like '%' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_prima = 0, '069: salvato dopo l''orario dell''avviso scelto: non parte');
    -- cambiare ora o avviso: vale l'ultima scelta, e la data di salvataggio riparte
    update public.persone set prossima_avviso_dal = now() - interval '1 day' where id = p69;
    perform growup_test.come(u3);
    update public.persone set prossima_nota = 'solo la nota' where id = p69;
    execute 'reset role';
    perform growup_test.ok((select prossima_avviso_dal = now() - interval '1 day' from public.persone where id = p69), '069: cambiando solo la nota la data di salvataggio resta');
    perform growup_test.come(u3);
    update public.persone set prossima_ora = time '11:00' where id = p69;
    execute 'reset role';
    perform growup_test.ok((select prossima_avviso_dal = now() from public.persone where id = p69), '069: cambiando l''ora la data di salvataggio riparte');
    delete from public.notifiche_inviate;
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare((d69 + time '10:30') at time zone 'Europe/Rome') where chiave like 'passo-' || p69 || '%');
    n_prima := (select count(*) from public.notifiche_da_inviare((d69 + time '09:30') at time zone 'Europe/Rome') where chiave like 'passo-' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 1 and n_prima = 0, '069: cambiata l''ora, l''avviso segue l''ora nuova');
    -- un cliente: «con un tuo cliente», indirizzo del cliente
    update public.persone set esito = 'cliente', prossima_per = 'consegna' where id = p69;
    execute 'set local role service_role';
    select corpo, url into c69, u69 from public.notifiche_da_inviare((d69 + time '10:30') at time zone 'Europe/Rome') where chiave like 'passo-' || p69 || '%';
    execute 'reset role';
    perform growup_test.ok(c69 like 'Hai un passo da fare con un tuo cliente%' and u69 = './?apri=cliente&id=' || p69, '069: cliente: l''indirizzo apre la scheda del cliente');
    -- senza ora nessun avviso
    update public.persone set prossima_ora = null where id = p69;
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare((d69 + time '10:30') at time zone 'Europe/Rome') where chiave like '%' || p69 || '%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 0, '069: senza ora nessun avviso');

    -- le scelte predefinite nel Profilo e l'incontro con lo sponsor: solo il partner stesso
    perform growup_test.come(u3);  -- B
    perform growup_test.ok((public.collega_profilo()->>'avviso_predefinito')::int = 30 and (public.collega_profilo()->>'avviso_piano_ieri')::boolean,
                           '069: all''inizio avviso predefinito 30 minuti e il giorno prima per i piani acceso');
    update public.partners set avviso_predefinito = 15, avviso_piano_ieri = false,
                               incontro_sponsor = oggi69 + 2, incontro_sponsor_ora = time '18:00', incontro_avviso = 60 where id = b;
    perform growup_test.ok((public.collega_profilo()->>'avviso_predefinito')::int = 15 and not (public.collega_profilo()->>'avviso_piano_ieri')::boolean
                           and public.collega_profilo()->>'incontro_sponsor_ora' = '18:00:00' and (public.collega_profilo()->>'incontro_avviso')::int = 60
                           and public.collega_profilo()->>'incontro_avviso_dal' is not null,
                           '069: B sceglie i suoi predefiniti, l''ora e l''avviso del primo incontro');
    perform growup_test.deve_fallire(format($q$update public.partners set avviso_predefinito = 10081 where id = %L$q$, b), '069: predefinito al massimo 7 giorni');
    perform growup_test.deve_fallire(format($q$update public.partners set incontro_avviso_dal = now() where id = %L$q$, b), '069: la data di salvataggio dell''incontro non si scrive');
    perform growup_test.deve_fallire(format($q$select avviso_predefinito from public.partners where id = %L$q$, b), '069: i predefiniti non si leggono dalla tabella (solo dal proprio profilo)');
    perform growup_test.come(u1);  -- R, upline di B
    update public.partners set avviso_predefinito = 0, incontro_sponsor_ora = time '07:00', incontro_avviso = -1 where id = b;
    perform growup_test.come(u4);  -- C, altra linea
    update public.partners set avviso_predefinito = 0, incontro_sponsor_ora = time '07:00' where id = b;
    execute 'reset role';
    perform growup_test.ok((select avviso_predefinito = 15 and incontro_sponsor_ora = time '18:00' and incontro_avviso = 60 from public.partners where id = b),
                           '069: né l''upline né un''altra linea cambiano le scelte di B');
    delete from public.notifiche_inviate;
    execute 'set local role service_role';
    select titolo, corpo, url into t69, c69, u69 from public.notifiche_da_inviare((oggi69 + 2 + time '17:00') at time zone 'Europe/Rome')
     where chiave like 'incontro-%' and partner_id = b;
    n_prima := (select count(*) from public.notifiche_da_inviare((oggi69 + 2 + time '16:59') at time zone 'Europe/Rome') where chiave like 'incontro-%');
    execute 'reset role';
    perform growup_test.ok(c69 = 'Hai l''incontro con il tuo sponsor. Tocca per aprire il percorso.' and u69 = './?apri=incontro'
                           and t69 = public.titolo_avviso(oggi69 + 2, time '18:00', oggi69 + 2) and n_prima = 0,
                           '069: l''incontro con lo sponsor un''ora prima, senza nomi, apre il percorso (' || coalesce(c69, 'niente') || ')');
    perform growup_test.come(u3);
    update public.partners set incontro_sponsor_ora = null where id = b;
    execute 'reset role';
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare((oggi69 + 2 + time '17:00') at time zone 'Europe/Rome') where chiave like 'incontro-%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 0, '069: incontro senza ora: nessun avviso');

    -- il riepilogo delle 8:30 resta uno solo con il pianificatore ogni 5 minuti
    perform growup_test.come(u3);
    insert into public.notifiche_previste (giorno, persone) values (oggi69, 2) on conflict (partner_id, giorno) do update set persone = 2;
    execute 'reset role';
    execute 'set local role service_role';
    n_giusto := (select count(*) from public.notifiche_da_inviare((oggi69 + time '08:30') at time zone 'Europe/Rome') where chiave like 'mattino-%' and partner_id = b);
    n_dopo5 := (select count(*) from public.notifiche_da_inviare((oggi69 + time '08:35') at time zone 'Europe/Rome') where chiave like 'mattino-%')
             + (select count(*) from public.notifiche_da_inviare((oggi69 + time '08:40') at time zone 'Europe/Rome') where chiave like 'mattino-%');
    perform public.notifiche_segna(b, 'mattino-' || oggi69);
    n_dopo6 := (select count(*) from public.notifiche_da_inviare((oggi69 + time '08:34') at time zone 'Europe/Rome') where chiave like 'mattino-%');
    execute 'reset role';
    perform growup_test.ok(n_giusto = 1 and n_dopo5 = 0 and n_dopo6 = 0, '069: il riepilogo delle 8:30 parte una volta sola (giri delle 8:35 e 8:40 vuoti)');
    delete from public.persone where id = p69; delete from public.notifiche_telefoni; delete from public.notifiche_inviate; delete from public.notifiche_previste;
    update public.partners set incontro_sponsor = null, incontro_sponsor_ora = null, incontro_avviso = null, avviso_predefinito = 30, avviso_piano_ieri = true where id = b;
  end;

  -- ---- 041: si entra solo con un invito personale ----
  declare
    ua uuid; ub uuid; ur uuid;
    n1 constant uuid := '00000000-0000-0000-0000-0000000009a1';  -- entra con l'invito di A, in attesa
    n2 constant uuid := '00000000-0000-0000-0000-0000000009a2';  -- prova a riusare lo stesso invito
    n3 constant uuid := '00000000-0000-0000-0000-0000000009a3';  -- prende il posto di una persona già nella mappa
    n4 constant uuid := '00000000-0000-0000-0000-0000000009a4';  -- inviti scaduti, annullati, rigenerati
    n5 constant uuid := '00000000-0000-0000-0000-0000000009a5';  -- un secondo telefono di chi è entrato con l'invito
    inv jsonb; inv2 jsonb; na text; n_prima int; n_dopo int; k1 text; k_vecchio text; id1 uuid; id_inv uuid; mappa uuid; z uuid;
    k_paola text;
  begin
    execute 'reset role';
    insert into auth.users (id, aud, role) values (n1, 'authenticated', 'authenticated'), (n2, 'authenticated', 'authenticated'),
      (n3, 'authenticated', 'authenticated'), (n4, 'authenticated', 'authenticated'), (n5, 'authenticated', 'authenticated');
    ua := (select user_id from public.accessi where partner_id = a limit 1);
    ub := (select user_id from public.accessi where partner_id = b limit 1);
    ur := (select user_id from public.accessi where partner_id = r limit 1);
    na := (select btrim(nome) from public.partners where id = a);
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway) values ('Mappa Prova', a, 'gestito', a, '9100009')
    returning id into mappa;
    perform growup_test.ok((select confermato_il is not null from public.partners where id = a)
                           and (select confermato_il is not null from public.partners where id = b), '041: A e B sono nella mappa');

    -- crea l'invito chi è nella mappa: nome e codice restano nel database, nel link solo un codice casuale
    perform growup_test.come(ua);
    inv := public.crea_invito('  Paola Prova ', '91-00001');
    k1 := inv->>'codice';
    perform growup_test.ok(k1 ~ '^[0-9a-f]{32}$', '041: il link ha solo un codice casuale di 32 caratteri');
    perform growup_test.ok((select nome = 'Paola Prova' and codice_amway = '9100001' and scade_il = now() + interval '7 days'
                              from public.inviti where id = (inv->>'id')::uuid), '041: nome e codice salvati, scade dopo 7 giorni');
    perform growup_test.deve_fallire('select codice_hash from public.inviti', '041: l''impronta del link non si legge');
    perform growup_test.deve_fallire($q$insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il)
                                     values ('x', public.my_partner_id(), 'X', '9100099', now() + interval '1 year')$q$,
                                     '041: gli inviti si creano solo con crea_invito');
    perform growup_test.deve_fallire(format($q$update public.inviti set nome = 'Altro', codice_amway = '9100098' where id = %L$q$, inv->>'id'),
                                     '041: nome e codice dell''invito non si cambiano');
    perform growup_test.deve_fallire($q$select public.crea_invito('', '9100003')$q$, '041: serve il nome');
    perform growup_test.deve_fallire($q$select public.crea_invito('X', '12')$q$, '041: serve un codice Amway valido');
    perform growup_test.deve_fallire($q$select public.crea_invito('X', '2000002')$q$, '041: non si invita chi usa già l''app');
    perform growup_test.come(ub);  -- B: «Mappa Prova» è nella mappa ma non sotto B (è sotto A)
    perform growup_test.deve_fallire($q$select public.crea_invito('Mappa Prova', '9100009')$q$,
                                     '041: chi è già nella mappa lo invita solo chi gli sta sopra');
    perform growup_test.ok(not exists (select 1 from public.inviti where id = (inv->>'id')::uuid), '041: B non vede gli inviti di A');
    perform growup_test.deve_fallire(format('select public.annulla_invito(%L)', inv->>'id'), '041: B non annulla l''invito di A');
    perform growup_test.deve_fallire(format('select public.rigenera_invito(%L)', inv->>'id'), '041: B non rigenera l''invito di A');

    -- la pagina d'ingresso: senza accesso vede solo se il link è aperto, e i nomi solo se lo è
    perform growup_test.come(null);
    perform growup_test.ok(public.invito_aperto(k1) - 'qualifiche' = jsonb_build_object('stato', 'ok', 'nome', 'Paola Prova', 'da', na),
                           '041: il link aperto mostra il nome dell''invitato e di chi invita');
    perform growup_test.ok(jsonb_array_length(public.invito_aperto(k1)->'qualifiche') = 19,
                           '043: con l''invito aperto arrivano le qualifiche per la pagina d''ingresso');
    perform growup_test.ok(not (public.invito_aperto(repeat('0', 32)) ? 'qualifiche'), '043: senza un invito aperto niente qualifiche');
    perform growup_test.deve_fallire('select chiave from public.stage_requirements', '043: anon non legge le tappe');
    perform growup_test.ok(public.invito_aperto(upper(k1))->>'stato' = 'ok', '041: il codice vale anche in maiuscolo');
    perform growup_test.ok(public.invito_aperto(repeat('0', 32)) = '{"stato":"sconosciuto"}'::jsonb, '041: un codice inventato non mostra niente');
    perform growup_test.deve_fallire('select * from public.inviti', '041: anon non legge gli inviti');
    perform growup_test.deve_fallire($q$select public.crea_invito('X', '9100004')$q$, '041: anon non crea inviti');
    perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', k1), '041: senza sessione non si entra');

    -- entra: in attesa sotto chi ha invitato, vede solo sé stesso; chi ha invitato riceve l'avviso
    perform growup_test.come(n1);
    inv2 := public.entra_con_invito(k1);
    id1 := (inv2->'profilo'->>'id')::uuid; k_paola := inv2->>'chiave';
    perform growup_test.ok((select count(*) from public.partners) = 1 and public.collega_profilo()->>'nome' = 'Paola Prova',
                           '041: chi entra vede solo sé stesso');
    perform growup_test.deve_fallire($q$select public.crea_invito('X', '9100005')$q$, '041: chi è in attesa non invita');
    perform growup_test.come(n2);
    perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', k1), '041: l''invito vale una volta sola');
    execute 'reset role';
    perform growup_test.ok((select sponsor_id = a and confermato_il is null and codice_amway = '9100001' from public.partners where id = id1),
                           '041: in attesa sotto chi ha invitato, con il codice scritto nell''invito');
    perform growup_test.ok((select usato_il is not null and usato_da = id1 from public.inviti where id = (inv->>'id')::uuid), '041: l''invito è segnato come usato');
    perform growup_test.ok(exists (select 1 from public.notifiche_eventi where partner_id = a and chiave = 'entrato-' || id1
                                     and position('Paola' in corpo) = 0), '041: chi ha invitato riceve l''avviso, senza nomi');
    perform growup_test.come(ua);
    perform growup_test.ok(exists (select 1 from public.in_attesa() where id = id1) and not exists (select 1 from public.partners where id = id1),
                           '041: chi ha invitato la vede in attesa, non nella struttura');
    perform growup_test.deve_fallire('select * from public.notifiche_eventi', '041: gli avvisi li legge solo il server');
    perform growup_test.deve_fallire(format('select public.annulla_invito(%L)', inv->>'id'), '041: un invito usato non si annulla');
    -- 11 dicembre 2026: l'invito usato resta tale (non sparisce, non si annulla) e chi è entrato continua a entrare con il suo
    -- link personale, anche da un telefono nuovo: account, accesso e dati non dipendono più dall'invito
    execute 'reset role';
    perform growup_test.ok((select usato_il is not null and annullato_il is null from public.inviti where id = (inv->>'id')::uuid),
                           'inviti: l''invito usato non diventa annullato');
    perform growup_test.come(n5);
    perform growup_test.ok((public.entra_con_chiave(k_paola)->>'id')::uuid = id1, 'inviti: chi è già entrato continua a entrare con il suo link');
    perform growup_test.come(ua);

    -- la mappa la mette al suo posto, sotto il suo sponsor vero (B): avvisi a chi ha invitato e a B
    perform growup_test.come(ur);
    perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}',
      '[{"codice":"9100001","nome":"Paola dalla mappa","sponsor":"2000002","vpp":10}]', '{}', '{}');
    execute 'reset role';
    perform growup_test.ok((select sponsor_id = b and confermato_il is not null from public.partners where id = id1),
                           '041: la mappa la mette sotto il suo sponsor vero e la conferma');
    perform growup_test.ok(exists (select 1 from public.notifiche_eventi where partner_id = a and chiave = 'al-posto-' || id1)
                           and exists (select 1 from public.notifiche_eventi where partner_id = b and chiave = 'al-posto-' || id1),
                           '041: avvisati chi ha invitato e lo sponsor vero');
    insert into public.notifiche_telefoni (partner_id, endpoint, p256dh, auth) values (a, 'https://fcm.googleapis.com/fcm/send/prova-a41', 'k', 'a');
    execute 'set local role service_role';
    n_prima := (select count(*) from public.notifiche_da_inviare(now()) where partner_id = a and chiave in ('evento-entrato-' || id1, 'evento-al-posto-' || id1));
    perform public.notifiche_segna(a, 'evento-entrato-' || id1);
    n_dopo := (select count(*) from public.notifiche_da_inviare(now()) where partner_id = a and chiave in ('evento-entrato-' || id1, 'evento-al-posto-' || id1));
    execute 'reset role';
    perform growup_test.ok(n_prima = 2, '041: i due avvisi di A partono al primo giro (' || n_prima || ')');
    perform growup_test.ok(n_dopo = 1, '041: un avviso mandato non si ripete');
    delete from public.notifiche_telefoni where partner_id = a; delete from public.notifiche_inviate where partner_id = a;

    -- già nella mappa: lo invita chi gli sta sopra e chi entra prende subito il suo posto, confermato
    perform growup_test.come(ua);
    inv := public.crea_invito('Mappa Prova', '9100009');
    perform growup_test.come(ur);
    inv2 := public.crea_invito('Mappa Prova bis', '9100009');  -- anche R, che sta sopra
    execute 'reset role';
    update public.partners set data_iscrizione = date '2026-11-20' where id = mappa;   -- la data di una mappa di prima
    perform growup_test.come(n3);
    perform growup_test.ok((public.entra_con_invito(inv->>'codice')->'profilo'->>'id')::uuid = mappa, '041: prende il profilo già nella mappa');
    execute 'reset role';
    perform growup_test.ok((select data_iscrizione from public.partners where id = mappa) = date '2026-11-20',
                           '079: chi entra già nella mappa tiene la data di iscrizione della mappa');
    perform growup_test.ok((select stato = 'attivo' and confermato_il is not null and sponsor_id = a from public.partners where id = mappa),
                           '041: subito confermato, al suo posto');
    perform growup_test.ok((select annullato_il is not null from public.inviti where id = (inv2->>'id')::uuid),
                           '041: gli altri inviti con lo stesso codice si chiudono');
    perform growup_test.ok(exists (select 1 from public.notifiche_eventi where partner_id = a and chiave = 'al-posto-' || mappa),
                           '041: chi ha invitato riceve l''avviso');
    perform growup_test.ok((select count(*) from public.notifiche_eventi where chiave = 'al-posto-' || mappa) = 1,
                           '041: un solo avviso se lo sponsor vero è chi ha invitato');

    -- scaduto, annullato, rigenerato
    perform growup_test.come(ua);
    inv := public.crea_invito('Scade Prova', '9100006');
    execute 'reset role';
    update public.inviti set scade_il = now() - interval '1 minute' where id = (inv->>'id')::uuid;
    perform growup_test.come(n4);
    perform growup_test.ok(public.invito_aperto(inv->>'codice')->>'stato' = 'scaduto', '041: dopo 7 giorni il link è scaduto');
    perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', inv->>'codice'), '041: con un link scaduto non si entra');
    perform growup_test.come(ua);
    perform public.annulla_invito((inv->>'id')::uuid);
    k_vecchio := inv->>'codice';
    inv := public.rigenera_invito((inv->>'id')::uuid);
    perform growup_test.ok(inv->>'codice' <> k_vecchio and (select annullato_il is null and scade_il > now() from public.inviti
                             where id = (inv->>'id')::uuid), '041: rigenerato: link nuovo, di nuovo aperto per 7 giorni');
    perform growup_test.come(n4);
    perform growup_test.ok(public.invito_aperto(k_vecchio)->>'stato' = 'sconosciuto', '041: il link vecchio non vale più');
    perform growup_test.come(ua);
    perform public.annulla_invito((inv->>'id')::uuid);
    perform growup_test.come(n4);
    perform growup_test.ok(public.invito_aperto(inv->>'codice')->>'stato' = 'annullato', '041: annullato da chi l''ha creato');
    perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', inv->>'codice'), '041: con un link annullato non si entra');
    perform growup_test.come(ua);
    inv := public.rigenera_invito((inv->>'id')::uuid);
    perform growup_test.come(n4);
    z := (public.entra_con_invito(inv->>'codice')->'profilo'->>'id')::uuid;
    perform growup_test.ok(z is not null, '041: con il link rigenerato si entra');

    -- chi invita viene bloccato: i suoi link non valgono più
    perform growup_test.come(ua);
    inv := public.crea_invito('Blocco Prova', '9100007');
    execute 'reset role';
    update public.partners set bloccato_il = now() where id = a;
    perform growup_test.come(null);
    perform growup_test.ok(public.invito_aperto(inv->>'codice')->>'stato' = 'sconosciuto', '041: chi è bloccato non fa entrare nessuno');
    execute 'reset role';
    update public.partners set bloccato_il = null where id = a;

    -- i permessi: senza accesso solo invito_aperto
    perform growup_test.ok(has_function_privilege('anon', 'public.invito_aperto(text)', 'execute')
                           and not has_function_privilege('anon', 'public.crea_invito(text,text)', 'execute')
                           and not has_function_privilege('anon', 'public.entra_con_invito(text,text,date,integer,integer)', 'execute')
                           and not has_function_privilege('authenticated', 'public.avvisa(uuid,text,text)', 'execute'),
                           '041: permessi delle funzioni degli inviti');
  end;

  -- ---- 042: di chi è in attesa l'upline riceve solo il nome ----
  declare
    ua uuid; ub uuid; n5 constant uuid := '00000000-0000-0000-0000-0000000009b1'; w uuid;
  begin
    execute 'reset role';
    insert into auth.users (id, aud, role) values (n5, 'authenticated', 'authenticated');
    ua := (select user_id from public.accessi where partner_id = a limit 1);
    ub := (select user_id from public.accessi where partner_id = b limit 1);
    perform growup_test.come(n5);
    w := (public.entra_con_invito(growup_test.invito(a, 'Walter Attesa', '9200001'))->'profilo'->>'id')::uuid;
    perform growup_test.come(ua);
    perform growup_test.ok(exists (select 1 from public.in_attesa() where id = w and nome = 'Walter Attesa'), '042: A vede Walter in attesa, con il nome');
    perform growup_test.ok((select count(*) from jsonb_object_keys((select to_jsonb(q42) from public.in_attesa() q42 where q42.id = w))) = 6
                           and not ((select to_jsonb(q42) from public.in_attesa() q42 where q42.id = w) ? 'codice_amway'),
                           '042: in_attesa non dà il codice Amway');
    perform growup_test.ok((select codice from public.attesa_nel_report(array['9200001', '9999998']) where id = w) = '9200001',
                           '042: l''anteprima dell''import riconosce Walter se il suo codice è nel report');
    perform growup_test.ok(not exists (select 1 from public.attesa_nel_report(array['9999998'])), '042: senza il suo codice nel report, niente');
    execute 'reset role';   -- 20.000 codici al giorno: oltre, rifiutato anche con poche richieste
    insert into public.attesa_richieste (partner_id, codici) values (a, 19999);
    perform growup_test.come(ua);
    perform growup_test.deve_fallire($q$select * from public.attesa_nel_report(array['9200001', '9200002'])$q$,
                                     '042: oltre 20.000 codici al giorno, rifiutato');
    execute 'reset role';
    delete from public.attesa_richieste where partner_id = a and codici = 19999;
    -- 30 richieste al giorno: la trentunesima è rifiutata (niente codici provati a caso)
    insert into public.attesa_richieste (partner_id, codici) select a, 1 from generate_series(1, 30 - (select count(*)::int
      from public.attesa_richieste where partner_id = a));
    perform growup_test.come(ua);
    perform growup_test.deve_fallire($q$select * from public.attesa_nel_report(array['9200001'])$q$, '042: oltre 30 richieste al giorno, rifiutato');
    perform growup_test.deve_fallire('select * from public.attesa_richieste', '042: le richieste non si leggono dall''app');
    perform growup_test.come(ub);  -- B è di lato rispetto a Walter (sotto A)
    perform growup_test.ok(not exists (select 1 from public.attesa_nel_report(array['9200001'])), '042: chi è di lato non lo riconosce');
    perform growup_test.come(null);
    perform growup_test.deve_fallire($q$select * from public.attesa_nel_report(array['9200001'])$q$, '042: anon non chiede niente');
  end;

  -- ---- 043: admin nel proprio gruppo, impostazioni con un profilo, punto di partenza, notifiche ----
  declare
    ra uuid; rx uuid; ua uuid; ur uuid; u9 constant uuid := '00000000-0000-0000-0000-0000000009c1';
    ok1 boolean; ok2 boolean; ok_n int := 0;
  begin
    execute 'reset role';
    insert into auth.users (id, aud, role) values (u9, 'authenticated', 'authenticated');
    ua := (select user_id from public.accessi where partner_id = a limit 1);
    ur := (select user_id from public.accessi where partner_id = r limit 1);
    -- un secondo admin dentro la linea di A, e una persona con l'app fuori dal suo gruppo (sotto R, di lato ad A)
    update public.partners set is_admin = true where id = a;
    insert into public.partners (nome, sponsor_id, stato, codice_amway, confermato_il, chiave_hash)
    values ('Fuori Gruppo', r, 'attivo', '9300001', now(), public.impronta('22222222222222222222222222222222')) returning id into rx;
    insert into public.accessi (user_id, partner_id) values (u9, rx);
    perform growup_test.come(ua);   -- A, admin: solo nel suo gruppo
    perform growup_test.deve_fallire(format('select public.nuova_chiave_per(%L)', rx), '043: un admin non crea link per chi è fuori dal suo gruppo');
    perform growup_test.deve_fallire(format('select public.blocca_app(%L, true)', rx), '043: un admin non blocca chi è fuori dal suo gruppo');
    perform growup_test.ok(length(public.nuova_chiave_per(b)) = 32, '043: un admin crea il link per chi è nel suo gruppo');
    perform growup_test.come(ur);   -- R, admin in cima: tutto il suo gruppo
    perform public.blocca_app(rx, true);
    perform public.blocca_app(rx, false);
    perform growup_test.ok(true, '043: l''admin in cima blocca e sblocca chi è nel suo gruppo');
    execute 'reset role';
    update public.partners set is_admin = false where id = a;
    delete from public.accessi where partner_id = rx; delete from public.partners where id = rx;

    -- impostazioni, tappe e livelli: solo con un profilo
    perform growup_test.come(u9);   -- telefono senza profilo (il suo profilo è stato tolto)
    perform growup_test.ok((select count(*) from public.settings) = 0 and (select count(*) from public.stage_requirements) = 0
                           and (select count(*) from public.percent_levels) = 0, '043: senza profilo non si leggono impostazioni, tappe e livelli');
    perform growup_test.come(ua);
    perform growup_test.ok((select count(*) from public.stage_requirements) = 19 and (select count(*) from public.settings) > 0,
                           '043: con un profilo sì');
    perform growup_test.ok(jsonb_array_length((select valore->'livelli' from public.settings where chiave = 'stabilita_cl21')) = 7
                           and (select bool_and(jsonb_array_length(rg->'soglie') = 7) from public.settings s,
                                jsonb_array_elements(s.valore->'righe') rg where s.chiave = 'stabilita_cl21'),
                           '044: i riferimenti della Stabilità (7 livelli, una soglia per livello) si leggono con un profilo');
    perform growup_test.ok(growup_test.righe($q$update public.settings set valore = '{}' where chiave = 'stabilita_cl21'$q$) = 0,
                           '044: un partner non cambia i riferimenti della Stabilità');

    -- il punto di partenza solo da modifica_partenza
    perform growup_test.deve_fallire($q$update public.partners set qualifica_iniziale = 'argento', pagamenti_iniziali = 3
                                     where id = public.my_partner_id()$q$, '043: il punto di partenza non si scrive direttamente');
    perform growup_test.ok(public.modifica_partenza('foundation_9', null, current_date, 2)->>'qualifica_iniziale' = 'foundation_9',
                           '043: con modifica_partenza sì');
    perform public.modifica_partenza(null, null, null, 0);

    -- notifiche: solo servizi ufficiali, e la prova con un limite
    perform growup_test.deve_fallire($q$insert into public.notifiche_telefoni (endpoint, p256dh, auth)
                                     values ('https://sito-qualsiasi.example/push', 'k', 'a')$q$, '043: un indirizzo che non è un servizio di notifiche è rifiutato');
    perform growup_test.deve_fallire(format('select public.notifiche_prova_ok(%L)', a), '043: notifiche_prova_ok solo per il server');
    execute 'reset role';
  end;
  declare
    ok1 boolean; ok2 boolean;
  begin
    execute 'set local role service_role';
    ok1 := public.notifiche_prova_ok(a);
    ok2 := public.notifiche_prova_ok(a);
    execute 'reset role';
    perform growup_test.ok(ok1 and not ok2, '043: la notifica di prova al massimo una volta al minuto');
    update public.notifiche_inviate set inviata_il = now() - interval '2 hours' where partner_id = a and chiave like 'prova-%';
    insert into public.notifiche_inviate (partner_id, chiave, inviata_il)
    select a, 'prova-x' || q9, now() - interval '2 hours' from generate_series(1, 9) q9;
    execute 'set local role service_role';
    ok1 := public.notifiche_prova_ok(a);
    execute 'reset role';
    perform growup_test.ok(not ok1, '043: al massimo 10 prove al giorno');
    delete from public.notifiche_inviate where partner_id = a and chiave like 'prova-%';
  end;

  -- ---- Copia dei dati: solo admin, con tutte le tabelle ----
  perform growup_test.come(u5);  -- A
  perform growup_test.deve_fallire('select public.copia_dati()', 'A non scarica la copia dei dati (non è admin)');
  perform growup_test.come(u1);  -- R admin
  perform growup_test.ok((select count(*) from jsonb_object_keys(public.copia_dati()->'tabelle')) = 15
                         and jsonb_array_length(public.copia_dati()->'tabelle'->'partners') >= 3, 'l''admin scarica la copia con tutte le tabelle');
  perform growup_test.ok(not exists (select 1 from jsonb_array_elements(public.copia_dati()->'tabelle'->'partners') j
                                      where j ? 'chiave_hash' or j ? 'email'), '042: nella copia né l''impronta delle chiavi né le email');
  perform growup_test.ok(jsonb_array_length(public.copia_dati()->'tabelle'->'obiettivi') >= 1
                         and not exists (select 1 from jsonb_array_elements(public.copia_dati()->'tabelle'->'obiettivi') j where j ? 'perche'),
                         '042: nella copia gli obiettivi senza il «perché»');
  perform growup_test.ok(exists (select 1 from jsonb_array_elements(public.copia_dati()->'tabelle'->'activities') j where j->>'tipo' = 'ordine'),
                         '042: gli ordini restano nella copia (servono a ripristinare)');
  execute 'reset role';

  -- ---- 044b: la data di ingresso dalla mappa fa fede; una data non valida si ignora ----
  perform growup_test.come(u1);
  perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470,"ingresso":"2015-03-04"}',
    '[{"codice":"8400001","nome":"Data Prova","sponsor":"2000001","vpp":1,"vpg":1,"ingresso":"2020-01-02"},
      {"codice":"8400002","nome":"Data Sbagliata","sponsor":"2000001","vpp":1,"vpg":1,"ingresso":"2020-02-31"},
      {"codice":"2000001","nome":"Anna","sponsor":"1000000","ingresso":"2019-05-06"}]', '{}', '{}');
  execute 'reset role';
  perform growup_test.ok((select data_iscrizione from public.partners where codice_amway = '8400001') = date '2020-01-02'
                         and (select data_iscrizione from public.partners where codice_amway = '8400002') is null,
                         '044b: la data di ingresso si salva, una data impossibile si ignora senza fermare l''import');
  perform growup_test.ok((select data_iscrizione from public.partners where id = r) = date '2015-03-04'
                         and (select data_iscrizione from public.partners where id = a) = date '2019-05-06',
                         '044b: la mappa fa fede anche per chi importa e per chi usa l''app');
  perform growup_test.come(u1);
  perform growup_test.deve_fallire($q$select public.data_ingresso('{"ingresso":"2020-01-01"}')$q$, '044b: la funzione interna non si chiama da fuori');
  execute 'reset role';
  delete from public.numeri_mese where partner_id in (select id from public.partners where codice_amway like '84000%');
  delete from public.partners where codice_amway like '84000%';
  -- ---- 047: i codici esteri si scartano e basta: p_esteri non nasconde e non cancella niente ----
  declare
    est uuid;
  begin
    perform growup_test.come(u1);
    perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}',
      '[{"codice":"8500001","nome":"Gia Salvato","sponsor":"2000001","vpp":10,"vpg":10}]', '{}', '{}');
    execute 'reset role';
    est := (select id from public.partners where codice_amway = '8500001');
    perform growup_test.come(u1);  -- anche l'admin: i codici mandati come esteri non toccano nessuno
    perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}', '[]', '{}', '{}', '{8500001}');
    perform growup_test.come(u5);
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60}', '[]', '{}', '{}', '{8500001}');
    execute 'reset role';
    perform growup_test.ok(exists (select 1 from public.partners where id = est and fuori_report_dal is null)
                           and not exists (select 1 from public.nascosti where nascosto_id = est),
                           '047: p_esteri non cancella e non nasconde nessuno, con l''import di un admin o di un partner');
    delete from public.numeri_mese where partner_id = est; delete from public.partners where id = est;
  end;

  -- ---- 046/050: chi ricompare riprende i suoi dati; l'import non cancella più nessuno (lo fa la pulizia della notte) ----
  declare
    vecchio uuid; ritorna uuid; ris uuid; m0 date := date_trunc('month', current_date)::date;
  begin
    perform growup_test.come(u1);  -- R
    perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}',
      '[{"codice":"8600001","nome":"Uscito Da Tanto","sponsor":"2000001","vpp":1,"vpg":1},
        {"codice":"8600002","nome":"Torna Presto","sponsor":"2000001","vpp":1,"vpg":1},
        {"codice":"8600003","nome":"Utente riservato","sponsor":"2000001","vpp":1,"vpg":1},
        {"codice":"8600004","nome":"Sotto Uscito","sponsor":"8600001","vpp":1,"vpg":1}]', '{}', '{}');
    execute 'reset role';
    vecchio := (select id from public.partners where codice_amway = '8600001');
    ritorna := (select id from public.partners where codice_amway = '8600002');
    ris := (select id from public.partners where codice_amway = '8600003');
    insert into public.activities (partner_id, tipo, inserito_da) values (ritorna, 'contatto', r);
    update public.partners set fuori_report_dal = (m0 - interval '12 months')::date, fuori_mappa_il = now() - interval '13 months' where id = vecchio;
    update public.partners set fuori_report_dal = (m0 - interval '11 months')::date, fuori_mappa_il = now() - interval '11 months' where id = ritorna;
    perform growup_test.come(u1);  -- R (admin): Torna e Utente riservato (col nome vero) sono nel file, Uscito no
    perform growup_test.ok(not ((public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":470}',
      '[{"codice":"8600002","nome":"Torna Presto","sponsor":"2000001","vpp":2,"vpg":2},
        {"codice":"8600003","nome":"Rita Vera","sponsor":"2000001","vpp":2,"vpg":2},
        {"codice":"8600004","nome":"Sotto Uscito","sponsor":"2000001","vpp":2,"vpg":2}]', '{}', '{}')) ? 'cancellati'),
      '050: l''import non cancella più nessuno, nemmeno quello dell''admin');
    execute 'reset role';
    perform growup_test.ok(exists (select 1 from public.partners where id = vecchio), '050: chi è fuori da 12 mesi lo cancella solo la pulizia della notte');
    perform growup_test.ok((select sponsor_id from public.partners where codice_amway = '8600004') = a, '046: chi stava sotto resta, al suo posto nel file');
    perform growup_test.ok((select fuori_report_dal is null and fuori_mappa_il is null from public.partners where id = ritorna)
                           and exists (select 1 from public.activities where partner_id = ritorna), '046: chi ricompare entro 12 mesi riprende i suoi dati');
    perform growup_test.ok((select nome from public.partners where id = ris) = 'Rita Vera', '046: «Utente riservato» prende il nome vero dal file');
    -- una mappa di un mese precedente salva i numeri di quel mese; la mappa di chiusura (scaricata dal 1° del mese dopo) li
    -- sostituisce; dopo, il mese non cambia più (076)
    perform growup_test.come(u1);
    perform public.salva_mese_passato((m0 - interval '1 month')::date, ((m0 - interval '1 month')::date + 10 + time '12:00') at time zone 'Europe/Rome',
                                      '{"codice":"1000000","vpp":11,"vpg":111}', '[]');
    perform public.salva_mese_passato((m0 - interval '1 month')::date, (m0 + time '00:30') at time zone 'Europe/Rome', '{"codice":"1000000","vpp":22,"vpg":222}', '[]');
    perform growup_test.deve_fallire(format($q$select public.salva_mese_passato(%L, now(), '{"codice":"1000000","vpp":33,"vpg":333}', '[]')$q$,
                                     (m0 - interval '1 month')::date), '076: con la mappa di chiusura già presente il mese non cambia più');
    execute 'reset role';
    perform growup_test.ok((select vpg from public.numeri_mese where partner_id = r and mese = (m0 - interval '1 month')::date) = 222,
                           '046: i numeri del mese sono quelli della mappa di chiusura');
    delete from public.numeri_mese where partner_id = r and mese = (m0 - interval '1 month')::date;
    delete from public.numeri_mese where partner_id in (select id from public.partners where codice_amway like '86000%');
    delete from public.activities where partner_id = ritorna;
    delete from public.partners where codice_amway like '86000%';
  end;

  -- ---- 050: chi usa l'app ed esce dalla mappa ha l'app bloccata; se rientra si sblocca; dopo 12 mesi si cancella ----
  declare
    uz constant uuid := '00000000-0000-0000-0000-0000000000c9';
    z uuid; g2 uuid;
  begin
    insert into auth.users (id, aud, role) values (uz, 'authenticated', 'authenticated');
    perform growup_test.come(uz);
    z := (public.entra_con_invito(growup_test.invito(a, 'Zaira Test', '8700001'))->'profilo'->>'id')::uuid;
    perform growup_test.come(u5);  -- A: la mappa mette Z al suo posto (confermata) e porta una persona senza app
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8700001","nome":"Zaira Test","sponsor":"2000001","vpp":5,"vpg":5},{"codice":"8700002","nome":"Gilda Test","sponsor":"2000001","vpp":1,"vpg":1}]',
      '{}', '{}');
    execute 'reset role';
    g2 := (select id from public.partners where codice_amway = '8700002');
    perform growup_test.come(u5);  -- A importa una mappa senza Z: l'app di Z si blocca
    perform growup_test.deve_fallire(format('select public.importa_mappa(current_date, now(), %L, %L, %L, %L)',
      '{"codice":"2000001","vpp":60,"vpg":100}', '[]', '{}', array[r]::text), '050: chi non è nella mia downline non si segna fuori');
    perform growup_test.ok((public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8700002","nome":"Gilda Test","sponsor":"2000001","vpp":1,"vpg":1}]', '{}', array[z])->>'bloccati')::int = 1,
      '050: chi usa l''app e non è più nella mappa ha l''app bloccata');
    perform growup_test.come(uz);
    perform growup_test.ok(public.my_partner_id() is null and public.stato_accesso() = 'fuori_mappa', '050: Z non entra più e sa perché (fuori_mappa)');
    perform growup_test.come(u1);  -- R non vede più Z
    perform growup_test.ok(not exists (select 1 from public.struttura_visibile() where id = z), '050: nessuno vede più chi è fuori dalla mappa');
    perform growup_test.come(u5);  -- Z ricompare nella mappa: si sblocca e riprende il suo posto
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8700001","nome":"Zaira Test","sponsor":"2000001","vpp":5,"vpg":5},{"codice":"8700002","nome":"Gilda Test","sponsor":"2000001","vpp":1,"vpg":1}]',
      '{}', '{}');
    perform growup_test.come(uz);
    perform growup_test.ok(public.my_partner_id() = z and public.stato_accesso() is null, '050: Z rientra nella mappa: l''app si sblocca da sola');
    -- di nuovo fuori, con G: dopo 12 mesi il controllo della notte li cancella con tutti i dati
    perform growup_test.come(u5);
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}', '[]', '{}', array[z, g2]);
    execute 'reset role';
    insert into public.activities (partner_id, tipo, inserito_da) values (g2, 'contatto', a);
    perform growup_test.ok(public.pulisci_fuori_mappa() = 0, '050: prima dei 12 mesi la pulizia non tocca nessuno');
    update public.partners set fuori_mappa_il = now() - interval '12 months' - interval '1 hour' where id in (z, g2);
    perform growup_test.ok(public.pulisci_fuori_mappa() = 2, '050: dopo 12 mesi fuori dalla mappa la pulizia della notte li cancella');
    perform growup_test.ok(not exists (select 1 from public.partners where id in (z, g2)) and not exists (select 1 from public.activities where partner_id = g2)
                           and not exists (select 1 from public.numeri_mese where partner_id in (z, g2)), '050: con tutti i loro dati');
    perform growup_test.come(uz);
    perform growup_test.ok(public.stato_accesso() = 'tolto', '050: il telefono di Z vede «accesso tolto»');
    perform growup_test.deve_fallire('select public.pulisci_fuori_mappa()', '050: la pulizia la fa solo il server');
    execute 'reset role';
  end;

  -- ---- 051: nello stesso mese l'admin fa sempre fede; un partner aggiorna solo con una mappa scaricata dopo ----
  declare
    q uuid;
  begin
    perform growup_test.come(u5);  -- A: mappa scaricata un'ora fa, Q sotto A
    perform public.importa_mappa(current_date, now() - interval '1 hour', '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8800001","nome":"Quarto Test","sponsor":"2000001","vpp":10,"vpg":10}]', '{}', '{}');
    execute 'reset role';
    q := (select id from public.partners where codice_amway = '8800001');
    perform growup_test.ok((select posizione_importata_il is not null and posizione_al < now() - interval '50 minutes' from public.partners where id = q),
                           '051: si salvano la data di scaricamento della mappa e l''ora dell''import');
    perform growup_test.come(u5);  -- A: una mappa scaricata prima (due ore fa) non cambia niente
    perform growup_test.ok((public.importa_mappa(current_date, now() - interval '2 hours', '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8800001","nome":"Quarto Test","sponsor":"2000002","vpp":99,"vpg":99}]', '{}', '{}')->>'piu_vecchi')::int >= 1,
      '051: la mappa di un partner scaricata prima non sostituisce i numeri');
    execute 'reset role';
    perform growup_test.ok((select sponsor_id from public.partners where id = q) = a
                           and (select vpg from public.numeri_mese where partner_id = q and mese = date_trunc('month', current_date)::date) = 10,
                           '051: né la posizione');
    perform growup_test.come(u1);  -- R (admin): la sua mappa fa fede anche se scaricata prima (tre ore fa)
    perform public.importa_mappa(current_date, now() - interval '3 hours', '{"codice":"1000000","vpp":120,"vpg":470}',
      '[{"codice":"2000001","nome":"Anna","sponsor":"1000000"},{"codice":"2000002","nome":"Bruno","sponsor":"2000001"},
        {"codice":"8800001","nome":"Quarto Test","sponsor":"2000002","vpp":55,"vpg":55}]', '{}', '{}');
    execute 'reset role';
    perform growup_test.ok((select sponsor_id from public.partners where id = q) = b
                           and (select vpg from public.numeri_mese where partner_id = q and mese = date_trunc('month', current_date)::date) = 55,
                           '051: la mappa dell''admin, quando viene caricata, torna a fare fede su tutto');
    perform growup_test.come(u5);  -- A dopo, con una mappa scaricata adesso: aggiorna la sua parte
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8800001","nome":"Quarto Test","sponsor":"2000001","vpp":12,"vpg":12}]', '{}', '{}');
    execute 'reset role';
    perform growup_test.ok((select sponsor_id from public.partners where id = q) = a
                           and (select vpg from public.numeri_mese where partner_id = q and mese = date_trunc('month', current_date)::date) = 12,
                           '051: dopo l''admin, la mappa di un partner scaricata dopo aggiorna la sua parte');
    delete from public.numeri_mese where partner_id = q; delete from public.partners where id = q;
  end;
  declare
    uw constant uuid := '00000000-0000-0000-0000-0000000000ca';
    w uuid;
  begin
    insert into auth.users (id, aud, role) values (uw, 'authenticated', 'authenticated');
    perform growup_test.come(uw);
    w := (public.entra_con_invito(growup_test.invito(a, 'Walter Test', '8800002'))->'profilo'->>'id')::uuid;
    perform growup_test.come(u5);
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8800002","nome":"Walter Test","sponsor":"2000001","vpp":1,"vpg":1}]', '{}', '{}');
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}', '[]', '{}', array[w]);
    execute 'reset role';
    perform growup_test.ok((select fuori_mappa_da = a and blocco_mappa from public.partners where id = w),
                           '051: resta scritto chi ha segnato una persona fuori dalla mappa');
    perform growup_test.come(u1);  -- R (admin) blocca anche lui l'app di W
    perform public.blocca_app(w, true);
    perform growup_test.come(u5);  -- W rientra nella mappa: il blocco dell'admin resta
    perform public.importa_mappa(current_date, now(), '{"codice":"2000001","vpp":60,"vpg":100}',
      '[{"codice":"8800002","nome":"Walter Test","sponsor":"2000001","vpp":1,"vpg":1}]', '{}', '{}');
    perform growup_test.come(uw);
    perform growup_test.ok(public.my_partner_id() is null and public.stato_accesso() = 'bloccato',
                           '051: chi rientra nella mappa ritrova l''app solo se non l''ha bloccata un admin');
    execute 'reset role';
    delete from public.numeri_mese where partner_id = w; delete from public.accessi where partner_id = w; delete from public.partners where id = w;
  end;

  -- ---- 052: il gruppo di un Platino che non usa l'app ----
  declare
    ux constant uuid := '00000000-0000-0000-0000-0000000000f1';
    uw constant uuid := '00000000-0000-0000-0000-0000000000f2';
    pl uuid; xx uuid; ww uuid; k text;
  begin
    insert into auth.users (id, aud, role) values (ux, 'authenticated', 'authenticated'), (uw, 'authenticated', 'authenticated');
    perform growup_test.come(u1);  -- R (admin) importa: il Platino P senza app, con il gruppo nascosto, e Q senza app (gruppo visibile)
    perform public.importa_mappa(current_date, now(), '{"codice":"1000000","vpp":120,"vpg":9000}',
      '[{"codice":"8900000","nome":"Platino Test","sponsor":"1000000","vpp":0,"vpg":5000,"percentuale":15,"linee":[],"nascoste":true},
        {"codice":"8900009","nome":"Qualcuno Visibile","sponsor":"1000000","vpp":10,"vpg":10,"linee":[],"nascoste":false}]', '{}', '{}');
    perform growup_test.deve_fallire(format('select public.crea_invito_platino(%L, %L, %L)', 'Xeno', '8900001',
      (select id from public.partners where codice_amway = '8900009')), '052: sotto chi non ha il gruppo nascosto non si invita così');
    execute 'reset role';
    pl := (select id from public.partners where codice_amway = '8900000');
    perform growup_test.come(u5);  -- A non è admin
    perform growup_test.deve_fallire(format('select public.crea_invito_platino(%L, %L, %L)', 'Xeno', '8900001', pl),
                                     '052: solo l''admin invita sotto un Platino');
    perform growup_test.come(u1);
    perform growup_test.deve_fallire(format('select public.crea_invito_platino(%L, %L, %L)', 'Doppio', '8900009', pl),
                                     '052: chi è già nella mappa si invita con l''invito di sempre');
    k := public.crea_invito_platino('Xeno Test', '8900001', pl)->>'codice';
    perform growup_test.come(ux);
    xx := (public.entra_con_invito(k)->'profilo'->>'id')::uuid;
    execute 'reset role';
    perform growup_test.ok((select sponsor_id = pl and area_platino = pl and confermato_il is null from public.partners where id = xx),
                           '052: X entra sotto il Platino, in attesa, nel gruppo del Platino');
    perform growup_test.come(ux);  -- X importa subito la sua mappa, anche se è in attesa
    perform public.importa_mappa(current_date, now(), '{"codice":"8900001","sponsor":"8900000","vpp":50,"vpg":800,"linee":[]}',
      '[{"codice":"8900002","nome":"Ypsilon Test","sponsor":"8900001","vpp":30,"vpg":30}]', '{}', '{}');
    execute 'reset role';
    perform growup_test.ok((select confermato_il is not null and sponsor_id = pl from public.partners where id = xx)
                           and (select sponsor_id from public.partners where codice_amway = '8900002') = xx,
                           '052: la sua mappa lo conferma e mette il suo gruppo sotto di lui');
    perform growup_test.come(u1);  -- nessun cumulo: i VP di gruppo del Platino restano quelli ufficiali della mappa di R
    select * into x from public.riepilogo_mese(current_date) where partner_id = pl;
    perform growup_test.ok(x.vp_gruppo = 5000, '052: i VP di chi è sotto il Platino non fanno cumulo con i suoi (' || x.vp_gruppo || ')');
    -- in mezzo: solo sopra chi usa l'app nel gruppo del Platino
    perform growup_test.deve_fallire(format('select public.crea_invito_platino(%L, %L, null, %L)', 'Fuori Area', '8900005', a),
                                     '052: fuori dal gruppo di un Platino nascosto non si inserisce nessuno in mezzo');
    k := public.crea_invito_platino('Walter Mezzo', '8900003', null, xx)->>'codice';
    perform growup_test.come(uw);
    ww := (public.entra_con_invito(k)->'profilo'->>'id')::uuid;
    execute 'reset role';
    perform growup_test.ok((select sponsor_id = pl and area_platino = pl from public.partners where id = ww)
                           and (select sponsor_id from public.partners where id = xx) = ww,
                           '052: W entra tra il Platino e X');
    perform growup_test.come(ux);  -- X reimporta: il suo sponsor (W) è nel gruppo del Platino, resta sotto di lui
    perform public.importa_mappa(current_date, now(), '{"codice":"8900001","sponsor":"8900003","vpp":50,"vpg":800,"linee":[]}', '[]', '{}', '{}');
    execute 'reset role';
    perform growup_test.ok((select sponsor_id from public.partners where id = xx) = ww, '052: X resta sotto il suo sponsor vero');
    -- il Platino comincia a usare l'app: tutto torna normale (niente più inviti «nel gruppo del Platino»)
    perform growup_test.come(u1);
    k := public.crea_invito_platino('Tardi Test', '8900004', pl)->>'codice';   -- creato prima che il Platino usi l'app
    execute 'reset role';
    update public.partners set stato = 'attivo', confermato_il = now() where id = pl;
    insert into auth.users (id, aud, role) values ('00000000-0000-0000-0000-0000000000f3', 'authenticated', 'authenticated');
    perform growup_test.come('00000000-0000-0000-0000-0000000000f3');
    perform growup_test.deve_fallire(format('select public.entra_con_invito(%L)', k),
                                     '052: un invito «sotto il Platino» non vale più se nel frattempo il Platino usa l''app');
    perform growup_test.come(u1);
    perform growup_test.deve_fallire(format('select public.crea_invito_platino(%L, %L, %L)', 'Dopo', '8900007', pl),
                                     '052: un Platino che usa l''app non è più «nascosto»');
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from information_schema.role_routine_grants
                                        where routine_name in ('sotto_di', 'platino_nascosto', 'area_platino_di') and grantee in ('anon', 'authenticated')),
                           '052: le funzioni interne non si chiamano dall''app');
    delete from public.numeri_mese where partner_id in (select id from public.partners where codice_amway like '89000%');
    delete from public.accessi where partner_id in (xx, ww);
    delete from public.inviti where codice_amway like '89000%';
    update public.partners set sponsor_id = null where codice_amway like '89000%';
    delete from public.partners where codice_amway like '89000%';
  end;

  -- ---- 053: le cerchie della Lista: solo di chi le crea ----
  declare
    ch uuid; ch2 uuid; pa uuid; pb uuid;
  begin
    perform growup_test.come(u5);  -- A
    insert into public.cerchie (nome) values ('Palestra') returning id into ch;
    insert into public.persone (nome) values ('Nome In Cerchia') returning id into pa;
    insert into public.persone_cerchie (persona_id, cerchia_id) values (pa, ch);
    perform growup_test.deve_fallire($q$insert into public.cerchie (nome) values ('  palestra ')$q$, '053: due cerchie con lo stesso nome no');
    insert into public.cerchie (nome) values ('Colleghi') returning id into ch2;
    insert into public.persone_cerchie (persona_id, cerchia_id) values (pa, ch2);
    perform growup_test.ok((select count(*) from public.persone_cerchie where persona_id = pa) = 2, '053: una persona in più cerchie');
    perform growup_test.come(u4);  -- C, un'altra persona
    perform growup_test.ok(not exists (select 1 from public.cerchie where id = ch) and not exists (select 1 from public.persone_cerchie where cerchia_id = ch),
                           '053: le cerchie di A non le vede nessun altro');
    insert into public.persone (nome) values ('Nome Di B') returning id into pb;
    perform growup_test.deve_fallire(format('insert into public.persone_cerchie (persona_id, cerchia_id) values (%L, %L)', pb, ch),
                                     '053: non si mette una persona nella cerchia di un altro');
    perform growup_test.ok(growup_test.righe(format('delete from public.cerchie where id = %L', ch)) = 0, '053: un altro non cancella la cerchia di A');
    perform growup_test.come(u1);  -- R, admin
    perform growup_test.ok(not exists (select 1 from public.cerchie where id = ch), '053: nemmeno l''admin vede le cerchie degli altri');
    perform growup_test.come(u5);  -- A cancella la cerchia: la persona resta nella Lista
    delete from public.cerchie where id = ch;
    perform growup_test.ok(exists (select 1 from public.persone where id = pa)
                           and (select count(*) from public.persone_cerchie where persona_id = pa) = 1,
                           '053: cancellando una cerchia la persona resta nella Lista (e nelle altre cerchie)');
    execute 'reset role';
    delete from public.persone where id in (pa, pb); delete from public.cerchie where id = ch2;
  end;

  -- ---- 054: le cerchie dei Clienti, separate da quelle della Lista ----
  declare
    cl uuid; li uuid;
  begin
    perform growup_test.come(u5);  -- A
    insert into public.cerchie (nome) values ('Bellezza') returning id into li;
    insert into public.cerchie (nome, tipo) values ('Bellezza', 'clienti') returning id into cl;
    perform growup_test.ok((select tipo from public.cerchie where id = li) = 'lista' and (select tipo from public.cerchie where id = cl) = 'clienti',
                           '054: lo stesso nome in una cerchia della Lista e in una dei Clienti');
    perform growup_test.deve_fallire($q$insert into public.cerchie (nome, tipo) values (' bellezza', 'clienti')$q$, '054: due cerchie dei Clienti con lo stesso nome no');
    perform growup_test.deve_fallire($q$insert into public.cerchie (nome, tipo) values ('Altro', 'segreta')$q$, '054: solo i tipi lista e clienti');
    perform growup_test.deve_fallire(format('update public.cerchie set tipo = %L where id = %L', 'lista', cl), '054: il tipo non si cambia');
    perform growup_test.come(u4);  -- C
    perform growup_test.ok(not exists (select 1 from public.cerchie where id = cl), '054: le cerchie dei Clienti di A non le vede nessun altro');
    execute 'reset role';
    delete from public.cerchie where id in (cl, li);
  end;

  -- ---- 055: i contatti si cancellano 24 mesi dopo l'ultimo passo o ordine ----
  declare
    vec uuid; avv uuid; nuo uuid; cli uuid; pas uuid; dic uuid; tv text; tn text; n int;
  begin
    perform growup_test.come(u5);  -- A
    insert into public.persone (nome) values ('Contatto Vecchio') returning id into vec;
    insert into public.persone (nome) values ('Contatto Quasi') returning id into avv;
    insert into public.persone (nome) values ('Contatto Nuovo') returning id into nuo;
    insert into public.persone (nome) values ('Cliente Che Compra') returning id into cli;
    insert into public.persone (nome) values ('Contatto Ripreso') returning id into pas;
    insert into public.ordini (persona_id, data) values (cli, (now() - interval '3 months')::date);
    insert into public.inviti_target (id, nome) values ('VECCHI', 'Target Vecchio'), ('NUOVO1', 'Target Nuovo');
    perform growup_test.come(u4);  -- C
    insert into public.persone (nome) values ('Contatto Di C') returning id into dic;
    execute 'reset role';
    -- si finge che il tempo sia passato (i trigger rimettono le date: qui si saltano)
    perform set_config('session_replication_role', 'replica', true);
    update public.persone set creato_il = now() - interval '25 months', aggiornato_il = now() - interval '25 months'
     where id in (vec, cli, pas, dic);
    update public.persone set creato_il = now() - interval '23 months 20 days', aggiornato_il = now() - interval '23 months 20 days'
     where id = avv;
    update public.inviti_target set creato_il = now() - interval '25 months' where id = 'VECCHI';
    perform set_config('session_replication_role', 'origin', true);
    perform growup_test.come(u5);  -- A fa un passo sul contatto ripreso: i 24 mesi ripartono
    insert into public.passi (persona_id, tipo) values (pas, 'contatto');
    perform growup_test.ok((select array_agg(persona_id order by si_cancella_il) from public.contatti_in_scadenza()) = array[vec, avv],
                           '055: nell''avviso solo le mie persone che si cancellano entro 30 giorni (non i clienti che comprano, non chi ha un passo nuovo)');
    perform growup_test.come(u4);  -- C
    perform growup_test.ok((select array_agg(persona_id) from public.contatti_in_scadenza()) = array[dic],
                           '055: ognuno vede solo le scadenze delle sue persone');
    perform growup_test.deve_fallire('select public.pulisci_contatti_scaduti()', '055: la cancellazione la fa solo il server');
    perform growup_test.deve_fallire('select * from public.contatti_scadenze()', '055: le scadenze di tutti non si leggono dall''app');
    perform growup_test.come(null);  -- chi non è entrato
    perform growup_test.deve_fallire('select * from public.contatti_in_scadenza()', '055: anon non legge le scadenze');
    execute 'reset role';
    n := public.pulisci_contatti_scaduti();
    perform growup_test.ok(n = 2 and not exists (select 1 from public.persone where id in (vec, dic))
                           and (select count(*) from public.persone where id in (avv, nuo, cli, pas)) = 4,
                           '055: la pulizia della notte cancella solo chi è fermo da 24 mesi; restano chi compra e chi ha un passo nuovo');
    perform growup_test.ok(not exists (select 1 from public.inviti_target where id = 'VECCHI')
                           and exists (select 1 from public.inviti_target where id = 'NUOVO1'),
                           '055: anche gli inviti del Target vecchi di 24 mesi si cancellano, i recenti restano');
    delete from public.inviti_target where id = 'NUOVO1';
    delete from public.ordini where persona_id = cli;
    delete from public.persone where id in (avv, nuo, cli, pas);
  end;

  -- ---- 061: «Chiuso senza risposta», un esito separato dai «No» ----
  declare
    sr uuid; n_no int; n_si int; ok boolean := false;
  begin
    perform growup_test.come(u5);  -- A
    insert into public.persone (nome) values ('Contatto Fermo') returning id into sr;
    insert into public.passi (persona_id, tipo) values (sr, 'contatto');
    insert into public.passi (persona_id, tipo, esito) values (sr, 'chiusura', 'senza_risposta');
    perform growup_test.ok((select esito from public.persone where id = sr) = 'senza_risposta',
                           '061: chiudendo senza risposta la persona prende l''esito nuovo');
    update public.persone set prossima_data = current_date + interval '6 months', prossima_per = 'contatto' where id = sr;
    perform growup_test.ok((select prossima_per from public.persone where id = sr) = 'contatto',
                           '061: il promemoria tra 6 mesi va nell''agenda');
    begin
      insert into public.passi (persona_id, tipo, esito) values (sr, 'chiusura', 'boh');
    exception when check_violation then ok := true; end;
    perform growup_test.ok(ok, '061: un esito che non esiste resta vietato');
    perform growup_test.come(u4);  -- C non vede né tocca le persone di A
    perform growup_test.ok(not exists (select 1 from public.persone where id = sr), '061: le persone di A restano solo di A');
    perform growup_test.come(u5);
    delete from public.persone where id = sr;
  end;

  -- ---- 062: il «Social» delle persone, come il telefono, lo legge solo chi ha scritto la persona ----
  declare
    so uuid; ok boolean := false; numeri text;
  begin
    perform growup_test.come(u5);  -- A
    insert into public.persone (nome, contatto, social) values ('Nome Social', '+390000000001', '@prova_social')
      returning id into so;
    perform growup_test.ok((select social from public.persone where id = so) = '@prova_social', '062: A salva il social di un suo nome');
    update public.persone set social = '@prova_social2' where id = so;
    perform growup_test.ok((select social from public.persone where id = so) = '@prova_social2', '062: A modifica il social');
    begin
      update public.persone set social = repeat('x', 81) where id = so;
    exception when check_violation then ok := true; end;
    perform growup_test.ok(ok, '062: il social ha al massimo 80 caratteri');
    perform growup_test.come(u1);  -- R, upline di A (e admin)
    perform growup_test.ok(not exists (select 1 from public.persone where id = so), '062: l''upline non legge né contatto né social di A');
    perform growup_test.ok((select count(*) from public.persone where social is not null or contatto is not null) = 0,
                           '062: l''upline non trova nessun contatto o social della lista di A');
    perform growup_test.ok(growup_test.righe(format('update public.persone set social = ''@altro'' where id = %L', so)) = 0,
                           '062: l''upline non modifica il social di A');
    numeri := public.numeri_persone(a)::text;  -- funziona solo per chi sta sopra A: R è davvero la sua upline
    perform growup_test.ok(numeri !~ 'prova_social|0000000001' and not (public.numeri_persone(a) ? 'social')
                           and not (public.numeri_persone(a) ? 'contatto'), '062: nei numeri per l''upline non ci sono né contatto né social');
    perform growup_test.ok(public.copia_dati()::text !~ 'prova_social|0000000001', '062: la copia dei dati non contiene contatto e social');
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                             where n.nspname = 'public' and (p.prosrc ~ '\msocial\M[^'']' or p.prosrc ~ '[^'']\mcontatto\M[^'']')
                               -- 091: experience_entra scrive i contatti di chi arriva dal link e confronta il numero; risponde solo con uno stato.
                               -- 093: experience_unisci li passa tra due persone dello stesso proprietario e non restituisce niente
                               and p.proname not in ('experience_entra', 'experience_unisci')),
                           '062: nessuna funzione del database legge le colonne contatto o social (tranne experience_entra ed experience_unisci)');
    perform growup_test.come(u5);
    delete from public.persone where id = so;
  end;

  -- ---- 065: l'avviso allo sponsor quando il nuovo chiude una fase (una volta sola, senza nomi, con la scheda) ----
  declare
    un  constant uuid := '00000000-0000-0000-0000-0000000000f8';   -- il nuovo
    un2 constant uuid := '00000000-0000-0000-0000-0000000000f9';   -- un secondo nuovo
    nf uuid; nf2 uuid; kn text;
    fase2 text; fase3 text; fase4 text;
  begin
    execute 'reset role';
    insert into auth.users (id, aud, role) values (un, 'authenticated', 'authenticated'), (un2, 'authenticated', 'authenticated');
    -- A invita un nuovo, iscritto da 3 giorni; la mappa lo mette sotto B (sponsor reale, usa l'app)
    kn := growup_test.invito(a, 'Nuovo Fasi', '8000065');
    perform growup_test.come(un);
    nf := (public.entra_con_invito(kn)->'profilo'->>'id')::uuid;
    execute 'reset role';
    update public.partners set data_iscrizione = current_date - 3 where id = nf;   -- la data arriva dalla mappa
    update public.partners set sponsor_id = b where id = nf;
    fase2 := 'fase2-' || nf; fase3 := 'fase3-' || nf; fase4 := 'fase4-' || nf;
    perform growup_test.ok((select url from public.notifiche_eventi where partner_id = a and chiave = 'entrato-' || nf) = './?partner=' || nf,
                           '065: anche l''avviso «è entrata in Growup» apre la scheda della persona (solo l''id)');
    -- fase 2: incontro fissato, poi i nomi: con 29 niente, al 30° l'avviso
    perform growup_test.come(un);
    update public.partners set incontro_sponsor = current_date + 1 where id = nf;
    insert into public.persone (nome) select 'Nome fasi ' || i from generate_series(1, 29) i;
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where chiave = fase2), '065: con 29 nomi la fase 2 non è chiusa');
    perform growup_test.come(un);
    insert into public.persone (nome) values ('Nome fasi 30');
    execute 'reset role';
    perform growup_test.ok((select corpo from public.notifiche_eventi where partner_id = a and chiave = fase2)
                             = 'Una persona che hai invitato ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.',
                           '065: fase 2 chiusa, l''avviso a chi ha invitato');
    perform growup_test.ok((select corpo from public.notifiche_eventi where partner_id = b and chiave = fase2)
                             = 'Un nuovo partner del tuo gruppo, sotto di te, ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.',
                           '065: e allo sponsor reale che usa l''app');
    perform growup_test.ok((select url from public.notifiche_eventi where partner_id = a and chiave = fase2) = './?partner=' || nf,
                           '065: l''avviso apre la scheda della persona (solo l''id interno)');
    perform growup_test.come(un);
    insert into public.persone (nome) values ('Nome fasi 31');
    update public.partners set incontro_sponsor = current_date + 2 where id = nf;
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.notifiche_eventi where chiave = fase2) = 2, '065: la fase 2 si annuncia una volta sola');
    -- fase 4 prima della 3 (ogni fase da sola): il primo piano, poi il primo cliente
    perform growup_test.come(un);
    insert into public.activities (partner_id, tipo) values (nf, 'piano');
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where chiave = fase4), '065: con il solo piano la fase 4 non è chiusa');
    perform growup_test.come(un);
    insert into public.activities (partner_id, tipo) values (nf, 'cliente');
    execute 'reset role';
    perform growup_test.ok((select corpo from public.notifiche_eventi where partner_id = a and chiave = fase4)
                             = 'Una persona che hai invitato ha mostrato il primo piano e ha il primo cliente: è il momento di un complimento.'
                           and (select count(*) from public.notifiche_eventi where chiave = fase4) = 2,
                           '065: fase 4 chiusa (anche prima della 3): l''avviso a chi ha invitato e allo sponsor');
    -- fase 3: la mappa mostra il primo ordine. Il controllo è alla fine dell'import, non per ogni riga della mappa
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (nf, date_trunc('month', current_date)::date, 60, 60, now());
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where chiave = fase3), '065: una riga della mappa da sola non fa partire niente');
    perform growup_test.ok(not exists (select 1 from pg_trigger t join pg_proc f on f.oid = t.tgfoid
                                        where t.tgrelid = 'public.numeri_mese'::regclass and not t.tgisinternal and f.prosrc ~ 'avvisa'),
                           '065: nessun trigger della mappa fa partire gli avvisi (non una volta per riga)');
    perform growup_test.ok((select prosrc from pg_proc where oid = 'public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[])'::regprocedure)
                             ~ 'perform public\.avvisa_primi_ordini\(\);\s+return jsonb_build_object'
                           and (select prosrc from pg_proc where oid = 'public.salva_mese_passato(date, timestamptz, jsonb, jsonb)'::regprocedure)
                             ~ 'perform public\.avvisa_primi_ordini\(\);\s+return n;',
                           '065: il controllo parte una volta alla fine di importa_mappa e di salva_mese_passato');
    perform public.avvisa_primi_ordini();
    perform growup_test.ok((select corpo from public.notifiche_eventi where partner_id = a and chiave = fase3)
                             = 'Una persona che hai invitato ha fatto il primo ordine: è il momento di un complimento.'
                           and (select corpo from public.notifiche_eventi where partner_id = b and chiave = fase3)
                             = 'Un nuovo partner del tuo gruppo, sotto di te, ha fatto il primo ordine: è il momento di un complimento.',
                           '065: fase 3 chiusa dalla mappa (anche importata da un upline): gli avvisi');
    perform public.avvisa_primi_ordini();
    perform growup_test.ok((select count(*) from public.notifiche_eventi where chiave = fase3) = 2, '065: la fase 3 si annuncia una volta sola');
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where chiave in (fase2, fase3, fase4)
                                        and (corpo ~ 'Fasi|8000065|Nome fasi' or url ~ 'Fasi|8000065')),
                           '065: negli avvisi né il nome né il codice Amway');
    -- lo sponsor cambia dopo: le fasi già annunciate non si ripetono al nuovo sponsor
    update public.partners set sponsor_id = c where id = nf;
    perform growup_test.come(un);
    insert into public.activities (partner_id, tipo) values (nf, 'piano');
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where partner_id = c and chiave in (fase2, fase3, fase4)),
                           '065: a un nuovo sponsor le fasi già annunciate non arrivano');
    -- fase 2 chiusa dall'incontro fissato dopo i 30 nomi (trigger sui partner); poi la partenza completata: niente più
    kn := growup_test.invito(a, 'Nuovo Fasi Due', '8000066');
    perform growup_test.come(un2);
    nf2 := (public.entra_con_invito(kn)->'profilo'->>'id')::uuid;
    insert into public.persone (nome) select 'Nome due ' || i from generate_series(1, 30) i;
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where chiave = 'fase2-' || nf2), '065: 30 nomi senza incontro: la fase 2 non è chiusa');
    perform growup_test.come(un2);
    update public.partners set incontro_sponsor = current_date + 1 where id = nf2;
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.notifiche_eventi where chiave = 'fase2-' || nf2) = 1,
                           '065: l''incontro fissato chiude la fase 2 (solo a chi ha invitato: lo sponsor è lui)');
    update public.partners set partenza_completata_il = now() where id = nf2;
    perform growup_test.come(un2);
    insert into public.activities (partner_id, tipo) values (nf2, 'piano'), (nf2, 'cliente');
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where chiave = 'fase4-' || nf2), '065: chi ha finito la partenza non manda avvisi');
    -- chi non è un nuovo (079: B, che all'ingresso ha dichiarato il Path to Bronze): nessun avviso
    insert into public.activities (partner_id, tipo) values (b, 'piano'), (b, 'cliente');
    insert into public.persone (proprietario, nome) select b, 'Nome B ' || i from generate_series(1, 30) i;
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where chiave ~ ('^fase[234]-' || b)), '065: chi non è un nuovo non manda avvisi');
    -- le funzioni non si chiamano dal telefono
    perform growup_test.come(u5);
    perform growup_test.deve_fallire(format('select public.avvisa_fasi_partenza(%L)', nf), '065: un telefono non chiama avvisa_fasi_partenza');
    perform growup_test.deve_fallire('select public.avvisa_primi_ordini()', '065: un telefono non chiama avvisa_primi_ordini');
    perform growup_test.deve_fallire('select count(*) from public.notifiche_eventi', '065: un telefono non legge gli avvisi');
    execute 'reset role';
  end;

  -- ---- 067: le caselle della strategia: solo del partner, 3 sotto Argento e 20 da Argento in su, solo nella sua downline ----
  declare
    eventi int;
    prima timestamptz;
  begin
    execute 'reset role';
    eventi := (select count(*) from public.notifiche_eventi);
    perform growup_test.come(u2);  -- A: B è nella sua downline ed è la sua linea frontale
    insert into public.strategia_caselle (posizione, tipo, persona_id) values (1, 'aiuta', b);
    insert into public.strategia_caselle (posizione, tipo, linea_id) values (2, 'profondita', b);
    insert into public.strategia_caselle (posizione, tipo) values (3, 'nuova_linea');
    perform growup_test.ok((select count(*) from public.strategia_caselle) = 3 and (select partner_id from public.strategia_caselle where posizione = 1) = a,
                           '067: A salva le sue 3 caselle (persona, in profondità, nuova linea)');
    perform growup_test.deve_fallire($q$insert into public.strategia_caselle (posizione, tipo) values (4, 'libera')$q$,
                                     '067: sotto Argento non più di 3 caselle');
    perform growup_test.deve_fallire(format($q$insert into public.strategia_caselle (partner_id, posizione, tipo) values (%L, 1, 'libera')$q$, c),
                                     '067: le caselle di un altro non si scrivono');
    perform growup_test.deve_fallire(format($q$update public.strategia_caselle set persona_id = %L where posizione = 1$q$, c),
                                     '067: «Persona che aiuti» solo nella propria downline (C è una collega)');
    perform growup_test.deve_fallire(format($q$update public.strategia_caselle set persona_id = %L where posizione = 1$q$, r),
                                     '067: «Persona che aiuti» mai lo sponsor');
    perform growup_test.deve_fallire(format($q$update public.strategia_caselle set persona_id = %L where posizione = 1$q$, a),
                                     '067: «Persona che aiuti» mai sé stesso');
    perform growup_test.deve_fallire(format($q$update public.strategia_caselle set linea_id = %L where posizione = 2$q$, c),
                                     '067: «Nuovo in profondità» solo per una propria linea frontale');
    perform growup_test.deve_fallire($q$update public.strategia_caselle set tipo = 'aiuta' where posizione = 3$q$,
                                     '067: «Persona che aiuti» senza la persona no');
    perform growup_test.deve_fallire($q$update public.strategia_caselle set posizione = 4 where posizione = 3$q$,
                                     '067: spostare una casella oltre la terza no');
    -- creato_il resta se la casella non cambia, riparte se cambia
    execute 'reset role';
    update public.strategia_caselle set creato_il = now() - interval '10 days' where partner_id = a;
    prima := (select creato_il from public.strategia_caselle where partner_id = a and posizione = 3);
    perform growup_test.come(u2);
    update public.strategia_caselle set tipo = 'nuova_linea' where posizione = 3;
    perform growup_test.ok((select creato_il from public.strategia_caselle where posizione = 3) = prima, '067: la casella uguale tiene la sua data');
    update public.strategia_caselle set tipo = 'libera' where posizione = 3;
    perform growup_test.ok((select creato_il from public.strategia_caselle where posizione = 3) > prima, '067: la casella cambiata riparte da oggi');
    -- nessun altro le vede: né la persona scelta, né la collega, né lo sponsor admin; nessun avviso
    perform growup_test.come(u3);  -- B, la persona scelta
    perform growup_test.ok((select count(*) from public.strategia_caselle) = 0, '067: la persona scelta non vede la casella');
    perform growup_test.come(u4);  -- C
    perform growup_test.ok((select count(*) from public.strategia_caselle) = 0, '067: la collega non vede le caselle di A');
    perform growup_test.ok(growup_test.righe('delete from public.strategia_caselle') = 0, '067: la collega non cancella le caselle di A');
    perform growup_test.come(u1);  -- R, sponsor e admin
    perform growup_test.ok((select count(*) from public.strategia_caselle) = 0, '067: lo sponsor (anche admin) non vede le caselle di A');
    perform growup_test.ok(growup_test.righe($q$update public.strategia_caselle set tipo = 'libera'$q$) = 0, '067: lo sponsor non cambia le caselle di A');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.notifiche_eventi) = eventi, '067: nessun avviso alla persona scelta');
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select * from public.strategia_caselle', '067: anon non legge le caselle');
    perform growup_test.deve_fallire('select public.strategia_caselle_max()', '067: anon non chiama strategia_caselle_max');
    -- da Argento in su: fino a 20 (qualifica dichiarata), e anche con un mese al 21% in una mappa
    execute 'reset role';
    update public.partners set qualifica_iniziale = 'argento' where id = a;
    perform growup_test.come(u2);
    perform growup_test.ok(public.strategia_caselle_max() = 20, '067: Argento dichiarato: 20 caselle');
    insert into public.strategia_caselle (posizione, tipo) select i, 'nuova_linea' from generate_series(4, 20) i;
    perform growup_test.ok((select count(*) from public.strategia_caselle) = 20, '067: da Argento 20 caselle');
    perform growup_test.deve_fallire($q$insert into public.strategia_caselle (posizione, tipo) values (21, 'libera')$q$, '067: mai più di 20');
    execute 'reset role';
    update public.partners set qualifica_iniziale = null where id = a;
    perform growup_test.come(u4);  -- C (9% dichiarato)
    perform growup_test.ok(public.strategia_caselle_max() = 3, '067: C al 9%: 3 caselle');
    execute 'reset role';
    insert into public.numeri_mese (partner_id, mese, vpg, percentuale, dati_al)
      values (c, date_trunc('month', current_date - 100)::date, 10500, 21, now())
      on conflict (partner_id, mese) do update set percentuale = 21;
    perform growup_test.come(u4);
    perform growup_test.ok(public.strategia_caselle_max() = 20, '067: un mese al 21% in una mappa (anche se poi è sceso): 20 caselle');
    insert into public.strategia_caselle (posizione, tipo) values (5, 'nuova_linea');
    execute 'reset role';
  end;

  -- ---- 078: le linee nascoste dallo schema «La tua struttura reale»: solo del partner, solo sue linee frontali; ----
  -- ---- si cancellano da sole se la linea esce dalla mappa o cambia sponsor ----
  declare
    sp uuid;
  begin
    execute 'reset role';
    sp := (select sponsor_id from public.partners where id = b);
    perform growup_test.come(u2);  -- A: B è la sua linea frontale
    insert into public.schema_linee_nascoste (persona_id) values (b);
    perform growup_test.ok((select count(*) from public.schema_linee_nascoste) = 1 and (select partner_id from public.schema_linee_nascoste) = a,
                           '078: A nasconde la sua linea B');
    perform growup_test.deve_fallire(format($q$insert into public.schema_linee_nascoste (persona_id) values (%L)$q$, c),
                                     '078: solo una propria linea frontale (C è una collega)');
    perform growup_test.deve_fallire(format($q$insert into public.schema_linee_nascoste (persona_id) values (%L)$q$, r),
                                     '078: mai lo sponsor');
    perform growup_test.deve_fallire(format($q$insert into public.schema_linee_nascoste (persona_id) values (%L)$q$, a),
                                     '078: mai sé stesso');
    perform growup_test.deve_fallire(format($q$insert into public.schema_linee_nascoste (partner_id, persona_id) values (%L, %L)$q$, c, b),
                                     '078: le linee nascoste di un altro non si scrivono');
    perform growup_test.deve_fallire(format($q$update public.schema_linee_nascoste set persona_id = %L$q$, c),
                                     '078: niente update (solo nascondi e mostra di nuovo)');
    -- nessun altro le vede: né la linea, né la collega, né lo sponsor admin
    perform growup_test.come(u3);  -- B
    perform growup_test.ok((select count(*) from public.schema_linee_nascoste) = 0, '078: la linea nascosta non lo vede');
    perform growup_test.come(u4);  -- C
    perform growup_test.ok((select count(*) from public.schema_linee_nascoste) = 0, '078: la collega non vede le linee nascoste di A');
    perform growup_test.ok(growup_test.righe('delete from public.schema_linee_nascoste') = 0, '078: la collega non le cancella');
    perform growup_test.come(u1);  -- R, sponsor e admin
    perform growup_test.ok((select count(*) from public.schema_linee_nascoste) = 0, '078: lo sponsor (anche admin) non le vede');
    perform growup_test.ok(growup_test.righe('delete from public.schema_linee_nascoste') = 0, '078: lo sponsor non le cancella');
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select * from public.schema_linee_nascoste', '078: anon non le legge');
    -- «Mostra di nuovo»: A la cancella
    perform growup_test.come(u2);
    perform growup_test.ok(growup_test.righe('delete from public.schema_linee_nascoste') = 1, '078: «Mostra di nuovo» toglie la riga');
    insert into public.schema_linee_nascoste (persona_id) values (b);
    -- la linea esce dalla mappa: la scelta si cancella da sola (e resta via quando rientra)
    execute 'reset role';
    update public.partners set fuori_report_dal = date_trunc('month', current_date)::date where id = b;
    perform growup_test.ok(not exists (select 1 from public.schema_linee_nascoste where persona_id = b), '078: la linea esce dalla mappa: la scelta si cancella');
    update public.partners set fuori_report_dal = null where id = b;
    perform growup_test.ok(not exists (select 1 from public.schema_linee_nascoste where persona_id = b), '078: rientrata nella mappa, la linea è di nuovo visibile');
    -- la linea cambia sponsor: la scelta si cancella da sola; un altro cambio di B non tocca le scelte di altri
    insert into public.schema_linee_nascoste (partner_id, persona_id) values (a, b);
    update public.partners set nome = nome where id = b;
    perform growup_test.ok(exists (select 1 from public.schema_linee_nascoste where persona_id = b), '078: un aggiornamento qualsiasi non cancella la scelta');
    update public.partners set sponsor_id = r where id = b;
    perform growup_test.ok(not exists (select 1 from public.schema_linee_nascoste where persona_id = b), '078: la linea cambia sponsor: la scelta si cancella');
    update public.partners set sponsor_id = sp where id = b;
    perform growup_test.deve_fallire('select public.schema_linee_nascoste_pulisci()', '078: la funzione del trigger non si chiama a mano');
    execute 'reset role';
  end;

  -- ---- 068: il Path to Bronze conta solo le linee nuove (dal 1° giugno 2026); le altre tappe non hanno la data ----
  execute 'reset role';
  perform growup_test.ok((select linee_nuove_dal from public.stage_requirements where chiave = 'path_to_bronze') = date '2026-06-01',
                         '068: Path to Bronze, linee nuove dal 1° giugno 2026');
  perform growup_test.ok((select count(*) from public.stage_requirements where linee_nuove_dal is not null) = 1,
                         '068: la data delle linee nuove c''è solo nel Path to Bronze');

  -- ---- 070: la chiusura come Partner segna da sola contatto, invito e piano (solo quelli che mancano) ----
  declare
    p70 uuid; q70 uuid; c70 uuid; r70 uuid; att70 int; con70 int; pia70 int;
  begin
    execute 'reset role';
    con70 := (select count(*) from public.activities where partner_id = a and tipo = 'contatto');
    pia70 := (select count(*) from public.activities where partner_id = a and tipo = 'piano');
    att70 := (select count(*) from public.activities where partner_id = a);
    -- senza passi prima: +1 contatto e +1 piano (l'invito non conta attività), fase «piano», follow-up mai
    perform growup_test.come(u2);  -- A
    insert into public.persone (nome) values ('Partner Prova') returning id into p70;
    insert into public.passi (persona_id, tipo, esito, data) values (p70, 'chiusura', 'partner', current_date - 2) returning id into c70;
    perform growup_test.ok((select count(*) from public.passi where persona_id = p70) = 4
                           and (select array_agg(tipo order by creato_il) from public.passi where persona_id = p70)
                               = array['contatto', 'invito', 'piano', 'chiusura'],
                           '070: chiusura Partner senza passi: contatto, invito, piano e la chiusura, in quest''ordine');
    perform growup_test.ok((select bool_and(segnato_con = c70 and data = current_date - 2 and proprietario = a and not importato)
                              from public.passi where persona_id = p70 and tipo <> 'chiusura'),
                           '070: i passi automatici sono di A, con la data della chiusura e collegati alla chiusura');
    perform growup_test.ok((select segnato_con is null from public.passi where id = c70), '070: la chiusura stessa non è automatica');
    perform growup_test.ok((select fase = 'piano' and esito = 'partner' from public.persone where id = p70), '070: la fase diventa «piano», l''esito resta Partner');
    perform growup_test.ok(not exists (select 1 from public.passi where persona_id = p70 and tipo = 'followup'), '070: il follow-up non si aggiunge');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a and tipo = 'contatto') = con70 + 1
                           and (select count(*) from public.activities where partner_id = a and tipo = 'piano') = pia70 + 1
                           and (select count(*) from public.activities where partner_id = a) = att70 + 2,
                           '070: chiusura Partner senza passi = +1 contatto e +1 piano, nient''altro');
    perform growup_test.ok((select count(*) from public.passi where persona_id = p70 and tipo = 'invito' and attivita_id is null) = 1,
                           '070: l''invito automatico non conta attività');
    -- solo il proprietario li vede: né lo sponsor, né un'altra linea, né l'admin
    perform growup_test.come(u1);  -- R, sponsor di A e admin
    perform growup_test.ok((select count(*) from public.passi where persona_id = p70) = 0, '070: lo sponsor (anche admin) non vede i passi automatici di A');
    perform growup_test.ok(growup_test.righe(format('delete from public.passi where segnato_con = %L', c70)) = 0, '070: lo sponsor non cancella i passi automatici di A');
    perform growup_test.ok(growup_test.righe(format('update public.passi set nota = ''x'' where segnato_con = %L', c70)) = 0, '070: lo sponsor non modifica i passi automatici di A');
    perform growup_test.come(u4);  -- C, altra linea
    perform growup_test.ok((select count(*) from public.passi where segnato_con is not null) = 0, '070: un''altra linea non vede passi automatici');
    perform growup_test.come(u3);  -- B, sotto A
    perform growup_test.ok((select count(*) from public.passi where segnato_con is not null) = 0, '070: chi è sotto non vede i passi automatici di A');
    -- dal telefono non si segna un passo come automatico (la colonna non è nel permesso di insert)
    perform growup_test.come(u2);
    perform growup_test.deve_fallire(format('insert into public.passi (persona_id, tipo, segnato_con) values (%L, ''contatto'', %L)', p70, c70),
                                     '070: un passo automatico non si scrive dal telefono');
    perform growup_test.deve_fallire(format('update public.passi set segnato_con = null where segnato_con = %L', c70),
                                     '070: il collegamento alla chiusura non si cambia dal telefono');
    -- «Riapri il percorso» non toglie i passi automatici
    insert into public.passi (persona_id, tipo) values (p70, 'riapri');
    perform growup_test.ok((select count(*) from public.passi where segnato_con = c70) = 3
                           and (select esito is null and fase = 'piano' from public.persone where id = p70),
                           '070: «Riapri il percorso» lascia i passi automatici (fase «piano», esito tolto)');
    -- cancellando la chiusura spariscono i passi automatici e le loro attività
    delete from public.passi where id = c70;
    perform growup_test.ok((select count(*) from public.passi where persona_id = p70 and tipo <> 'riapri') = 0
                           and (select fase = 'lista' from public.persone where id = p70),
                           '070: cancellando la chiusura si cancellano anche i passi automatici');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a) = att70,
                           '070: cancellando la chiusura si tolgono anche le attività dei passi automatici');

    -- con contatto e piano già segnati (il piano ha già aggiunto l'invito che mancava, 071): la chiusura non aggiunge
    -- niente e non conta niente in più
    perform growup_test.come(u2);
    insert into public.passi (persona_id, tipo, data) values (p70, 'contatto', current_date - 10);
    insert into public.passi (persona_id, tipo, data) values (p70, 'piano', current_date - 5) returning id into q70;
    perform growup_test.ok((select count(*) from public.passi where segnato_con = q70) = 1
                           and (select tipo from public.passi where segnato_con = q70) = 'invito',
                           '071: il piano con il contatto già segnato aggiunge solo l''invito che manca');
    execute 'reset role';
    att70 := (select count(*) from public.activities where partner_id = a);
    perform growup_test.come(u2);
    insert into public.passi (persona_id, tipo, esito) values (p70, 'chiusura', 'partner') returning id into c70;
    perform growup_test.ok((select count(*) from public.passi where persona_id = p70 and tipo = 'contatto') = 1
                           and (select count(*) from public.passi where persona_id = p70 and tipo = 'invito') = 1
                           and (select count(*) from public.passi where persona_id = p70 and tipo = 'piano') = 1
                           and (select count(*) from public.passi where segnato_con = c70) = 0,
                           '070: con contatto, invito e piano già segnati la chiusura Partner non aggiunge niente');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a) = att70,
                           '070: con contatto, invito e piano già segnati: nessun conteggio in più');
    -- una seconda chiusura Partner non aggiunge niente (ci sono già tutti e tre)
    perform growup_test.come(u2);
    insert into public.passi (persona_id, tipo) values (p70, 'riapri');
    insert into public.passi (persona_id, tipo, esito) values (p70, 'chiusura', 'partner') returning id into r70;
    perform growup_test.ok((select count(*) from public.passi where segnato_con = r70) = 0, '070: niente doppioni con una seconda chiusura Partner');

    -- solo l'esito Partner, e mai per le chiusure importate
    insert into public.persone (nome) values ('Cliente Prova') returning id into q70;
    insert into public.passi (persona_id, tipo, esito) values (q70, 'chiusura', 'cliente');
    insert into public.persone (nome) values ('No Prova') returning id into r70;
    insert into public.passi (persona_id, tipo, esito) values (r70, 'chiusura', 'no');
    insert into public.passi (persona_id, tipo, esito) values (r70, 'riapri', null);
    insert into public.passi (persona_id, tipo, esito) values (r70, 'chiusura', 'non_ora');
    insert into public.passi (persona_id, tipo) values (r70, 'riapri');
    insert into public.passi (persona_id, tipo, esito) values (r70, 'chiusura', 'senza_risposta');
    perform growup_test.ok((select count(*) from public.passi where persona_id in (q70, r70) and tipo <> 'chiusura' and tipo <> 'riapri') = 0,
                           '070: Cliente, No, Non ora e Chiuso senza risposta non aggiungono passi');
    insert into public.persone (nome) values ('Importata Prova') returning id into r70;
    insert into public.passi (persona_id, tipo, esito, importato) values (r70, 'chiusura', 'partner', true);
    perform growup_test.ok((select count(*) from public.passi where persona_id = r70) = 1, '070: una chiusura Partner importata non aggiunge passi');
    delete from public.persone where id in (p70, q70, r70);
    execute 'reset role';
    perform growup_test.ok(not has_function_privilege('authenticated', 'public.passi_precedenti()', 'execute')
                           and not has_function_privilege('anon', 'public.passi_precedenti()', 'execute'),
                           '070/071: la funzione del trigger non si chiama dal telefono');
    perform growup_test.ok(to_regprocedure('public.passi_chiusura_partner()') is null
                           and not exists (select 1 from pg_trigger where tgname = 'passi_chiusura_partner'),
                           '071: la regola della 070 è allargata, non doppia (niente più passi_chiusura_partner)');
  end;

  -- ---- 071: i passi precedenti si spuntano da soli (invito, piano, follow-up; la chiusura Partner come nella 070) ----
  declare
    p71 uuid; q71 uuid; s71 uuid; con71 int; pia71 int; att71 int;
  begin
    execute 'reset role';
    con71 := (select count(*) from public.activities where partner_id = a and tipo = 'contatto');
    pia71 := (select count(*) from public.activities where partner_id = a and tipo = 'piano');
    att71 := (select count(*) from public.activities where partner_id = a);
    -- Piano su una persona In lista = +1 contatto e +1 piano (l'invito aggiunto senza attività)
    perform growup_test.come(u2);  -- A
    insert into public.persone (nome) values ('Lista Prova') returning id into p71;
    insert into public.passi (persona_id, tipo, data) values (p71, 'piano', current_date - 1) returning id into s71;
    perform growup_test.ok((select array_agg(tipo order by creato_il) from public.passi where persona_id = p71) = array['contatto', 'invito', 'piano'],
                           '071: piano su una persona In lista: contatto, invito e piano, in quest''ordine');
    perform growup_test.ok((select bool_and(segnato_con = s71 and data = current_date - 1 and proprietario = a and not importato)
                              from public.passi where persona_id = p71 and id <> s71),
                           '071: contatto e invito automatici sono di A, con la data del piano e collegati al piano');
    perform growup_test.ok((select fase from public.persone where id = p71) = 'piano', '071: la fase diventa «piano»');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a and tipo = 'contatto') = con71 + 1
                           and (select count(*) from public.activities where partner_id = a and tipo = 'piano') = pia71 + 1
                           and (select count(*) from public.activities where partner_id = a) = att71 + 2,
                           '071: Piano su una persona In lista = +1 contatto e +1 piano');
    -- Piano su una persona con il contatto già segnato = solo +1 piano (si aggiunge l'invito, che non conta)
    perform growup_test.come(u2);
    insert into public.persone (nome) values ('Contattata Prova') returning id into q71;
    insert into public.passi (persona_id, tipo) values (q71, 'contatto');
    execute 'reset role';
    con71 := (select count(*) from public.activities where partner_id = a and tipo = 'contatto');
    pia71 := (select count(*) from public.activities where partner_id = a and tipo = 'piano');
    att71 := (select count(*) from public.activities where partner_id = a);
    perform growup_test.come(u2);
    insert into public.passi (persona_id, tipo) values (q71, 'piano') returning id into s71;
    perform growup_test.ok((select count(*) from public.passi where persona_id = q71 and tipo = 'contatto') = 1
                           and (select array_agg(tipo) from public.passi where segnato_con = s71) = array['invito'],
                           '071: piano con il contatto già segnato: si aggiunge solo l''invito');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a and tipo = 'contatto') = con71
                           and (select count(*) from public.activities where partner_id = a and tipo = 'piano') = pia71 + 1
                           and (select count(*) from public.activities where partner_id = a) = att71 + 1,
                           '071: Piano su una persona con il contatto già segnato = solo +1 piano');
    -- invito → solo il contatto; follow-up → contatto, invito, piano (mai il follow-up stesso)
    perform growup_test.come(u2);
    delete from public.persone where id in (p71, q71);
    execute 'reset role';
    con71 := (select count(*) from public.activities where partner_id = a and tipo = 'contatto');
    att71 := (select count(*) from public.activities where partner_id = a);
    perform growup_test.come(u2);
    insert into public.persone (nome) values ('Invito Prova') returning id into p71;
    -- (è anche l'invito che l'app segna quando si mette un Piano in agenda: «Sì, appuntamento fissato», data di oggi)
    insert into public.passi (persona_id, tipo, reazione) values (p71, 'invito', 'Sì, appuntamento fissato') returning id into s71;
    perform growup_test.ok((select array_agg(tipo order by creato_il) from public.passi where persona_id = p71) = array['contatto', 'invito']
                           and (select segnato_con from public.passi where persona_id = p71 and tipo = 'contatto') = s71,
                           '071: invito su una persona In lista: si aggiunge il contatto');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a and tipo = 'contatto') = con71 + 1
                           and (select count(*) from public.activities where partner_id = a) = att71 + 1,
                           '071: Piano in agenda per una persona In lista (invito di oggi) = +1 contatto nei numeri, nient''altro');
    perform growup_test.come(u2);
    insert into public.persone (nome) values ('Followup Prova') returning id into q71;
    insert into public.passi (persona_id, tipo) values (q71, 'followup') returning id into s71;
    perform growup_test.ok((select array_agg(tipo order by creato_il) from public.passi where persona_id = q71) = array['contatto', 'invito', 'piano', 'followup']
                           and (select count(*) from public.passi where segnato_con = s71) = 3,
                           '071: follow-up su una persona In lista: contatto, invito e piano, in quest''ordine; un solo follow-up');
    -- un secondo follow-up non aggiunge niente (nessun doppione)
    insert into public.passi (persona_id, tipo) values (q71, 'followup') returning id into s71;
    perform growup_test.ok((select count(*) from public.passi where segnato_con = s71) = 0
                           and (select count(*) from public.passi where persona_id = q71 and tipo in ('contatto', 'invito', 'piano')) = 3,
                           '071: niente doppioni con un secondo follow-up');
    -- cancellando il passo che li ha creati se ne vanno anche quelli automatici, con le loro attività
    s71 := (select id from public.passi where persona_id = q71 and tipo = 'followup' order by creato_il limit 1);
    execute 'reset role';
    att71 := (select count(*) from public.activities where partner_id = a);
    perform growup_test.come(u2);
    delete from public.passi where id = s71;
    perform growup_test.ok((select array_agg(tipo) from public.passi where persona_id = q71) = array['followup'],
                           '071: cancellando il follow-up si cancellano anche i passi automatici collegati');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a) = att71 - 2,
                           '071: con loro se ne vanno le attività del contatto e del piano automatici');
    -- «Riapri il percorso» non li toglie; i passi importati, le note e il contatto non aggiungono niente
    perform growup_test.come(u2);
    insert into public.passi (persona_id, tipo, esito) values (p71, 'chiusura', 'no');
    insert into public.passi (persona_id, tipo) values (p71, 'riapri');
    perform growup_test.ok((select count(*) from public.passi where persona_id = p71 and segnato_con is not null) = 1,
                           '071: «Riapri il percorso» lascia i passi automatici');
    delete from public.persone where id in (p71, q71);
    insert into public.persone (nome) values ('Importata Prova 71') returning id into p71;
    insert into public.passi (persona_id, tipo, importato) values (p71, 'piano', true);
    insert into public.passi (persona_id, tipo) values (p71, 'nota');
    perform growup_test.ok((select count(*) from public.passi where persona_id = p71) = 2, '071: un piano importato e una nota non aggiungono passi');
    insert into public.persone (nome) values ('Chiusure Prova 71') returning id into q71;
    insert into public.passi (persona_id, tipo, esito) values (q71, 'chiusura', 'cliente');
    insert into public.passi (persona_id, tipo) values (q71, 'riapri');
    insert into public.passi (persona_id, tipo, esito) values (q71, 'chiusura', 'non_ora');
    insert into public.passi (persona_id, tipo) values (q71, 'riapri');
    insert into public.passi (persona_id, tipo, esito) values (q71, 'chiusura', 'senza_risposta');
    perform growup_test.ok((select count(*) from public.passi where persona_id = q71 and segnato_con is not null) = 0,
                           '071: le chiusure Cliente, Non ora e Chiuso senza risposta non aggiungono passi');
    -- RLS: i passi automatici sono del proprietario della persona e nessun altro li vede
    insert into public.passi (persona_id, tipo) values (q71, 'followup') returning id into s71;
    perform growup_test.ok((select count(*) from public.passi where segnato_con = s71 and proprietario = a) = 3, '071: i passi automatici sono di A');
    perform growup_test.come(u1);  -- R, sponsor di A e admin
    perform growup_test.ok((select count(*) from public.passi where segnato_con = s71) = 0, '071: lo sponsor (anche admin) non vede i passi automatici di A');
    perform growup_test.ok(growup_test.righe(format('delete from public.passi where segnato_con = %L', s71)) = 0, '071: lo sponsor non li cancella');
    perform growup_test.come(u4);  -- C, altra linea
    perform growup_test.ok((select count(*) from public.passi where segnato_con = s71) = 0, '071: un''altra linea non li vede');
    perform growup_test.come(u3);  -- B, sotto A
    perform growup_test.ok((select count(*) from public.passi where segnato_con = s71) = 0, '071: chi è sotto non li vede');
    -- dal telefono non si segna un passo come automatico
    perform growup_test.come(u2);
    perform growup_test.deve_fallire(format('insert into public.passi (persona_id, tipo, segnato_con) values (%L, ''invito'', %L)', q71, s71),
                                     '071: un passo automatico non si scrive dal telefono');
    delete from public.persone where id in (p71, q71);
  end;

  -- ---- 072: la fotografia dei mesi chiusi ----
  declare
    m72 date := (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '2 months')::date;
    m71 date := (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '1 month')::date;
    v72 date := (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '13 months')::date;
    k72 text;
    n72 int;
  begin
    execute 'reset role';
    perform growup_test.ok((select codice_amway from public.partners where id = r) = '1000000' and (select codice_amway from public.partners where id = a) = '2000001'
                           and (select codice_amway from public.partners where id = b) = '2000002' and (select codice_amway from public.partners where id = c) = '2000003',
                           '072: i codici di prova di R, A, B e C');
    -- R importa la mappa di due mesi fa (mese passato): la fotografia ha R e il suo gruppo, la riga staccata no
    perform growup_test.come(u1);
    perform growup_test.ok(public.my_partner_id() = r, '072: u1 è R');
    perform public.salva_mese_passato(m72, (m72 + 10 + time '12:00') at time zone 'Europe/Rome',
      '{"codice":"1000000","nome":"Radice Mappa","vpp":120,"vpg":900,"percentuale":6}',
      '[{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":60,"vpg":500},
        {"codice":"2000002","nome":"Bruno Mappa","sponsor":"2000001","vpp":40,"vpg":200},
        {"codice":"7700001","nome":"Gino Senza App","sponsor":"2000002","vpp":10,"vpg":10},
        {"codice":"2000003","nome":"Carla Mappa","sponsor":"1000000","vpp":30,"vpg":100},
        {"codice":"7700009","nome":"Riga Staccata","sponsor":"9999999","vpp":1,"vpg":1}]');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.fotografie_mesi where mese = m72) = 5
                           and not exists (select 1 from public.fotografie_mesi where codice = '7700009'),
                           '072: R importa: nella fotografia R e il suo gruppo (la riga staccata dal gruppo no)');
    perform growup_test.ok((select sponsor = '2000002' and vpp = 10 and nome = 'Gino Senza App' from public.fotografie_mesi where mese = m72 and codice = '7700001'),
                           '072: anche chi non usa l''app, con il suo sponsor e i suoi VP della mappa');
    -- dal telefono la tabella non si legge né si scrive, nemmeno l'admin
    perform growup_test.come(u1);
    perform growup_test.deve_fallire('select * from public.fotografie_mesi', '072: nemmeno l''admin legge la tabella direttamente');
    perform growup_test.deve_fallire(format('update public.fotografie_mesi set vpp = 1 where mese = %L', m72), '072: nemmeno l''admin la cambia dall''app');
    perform growup_test.deve_fallire(format('delete from public.fotografie_mesi where mese = %L', m72), '072: nemmeno l''admin la cancella dall''app');
    perform growup_test.deve_fallire(format('insert into public.fotografie_mesi (mese, codice, nome, dati_al) values (%L, %L, %L, now())', m72, '7700002', 'Finto'),
                                     '072: nessuno aggiunge righe dall''app');
    perform growup_test.deve_fallire(format('select public.salva_fotografia(%L, %L, now(), %L, %L)', '1000000', m72, '{}', '[]'),
                                     '072: la copia la scrive solo l''import, non si chiama dal telefono');
    perform growup_test.deve_fallire('select public.pulisci_fotografie()', '072: la pulizia non si chiama dal telefono');
    -- R vede tutto il suo gruppo, senza il proprio sponsor
    perform growup_test.ok((select count(*) from public.fotografia_mese(m72)) = 5, '072: R vede tutta la sua fotografia');
    perform growup_test.ok((select sponsor is null and livello = 1 from public.fotografia_mese(m72) where codice = '1000000'), '072: la prima riga è chi guarda');
    perform growup_test.ok(exists (select 1 from public.fotografie_mie() where mese = m72), '072: il mese è tra le fotografie di R');
    -- A: lui e la parte sotto di lui, mai R (il suo sponsor non viene restituito)
    perform growup_test.come(u5);
    perform growup_test.ok(public.my_partner_id() = a, '072: u5 è A');
    perform growup_test.ok((select string_agg(codice, ',' order by codice) from public.fotografia_mese(m72)) = '2000001,2000002,7700001',
                           '072: A vede solo sé e chi stava sotto di lui (B e Gino)');
    perform growup_test.ok((select sponsor from public.fotografia_mese(m72) where codice = '2000001') is null, '072: A non vede il codice del suo sponsor (l''upline)');
    -- B (sotto A): solo B e Gino; C (altra linea): solo C
    perform growup_test.come(u1);   -- B era stato scollegato più su: l'admin gli dà una chiave nuova
    k72 := public.nuova_chiave_per(b);
    perform growup_test.come(u3);
    perform public.entra_con_chiave(k72);
    perform growup_test.ok(public.my_partner_id() = b and (select string_agg(codice, ',' order by codice) from public.fotografia_mese(m72)) = '2000002,7700001',
                           '072: il downline B vede solo sé e chi stava sotto di lui, mai A né R');
    perform growup_test.come(u4);
    perform growup_test.ok(public.my_partner_id() = c and (select string_agg(codice, ',' order by codice) from public.fotografia_mese(m72)) = '2000003',
                           '072: C, un''altra linea, vede solo sé');
    -- un telefono non collegato non vede niente; senza accesso si rifiuta
    perform growup_test.come(u7);
    perform growup_test.ok(public.my_partner_id() is distinct from r and (select count(*) from public.fotografia_mese(m72)) <= 1,
                           '072: un telefono di un''altra persona non vede la fotografia degli altri');
    perform growup_test.come(null);
    perform growup_test.deve_fallire(format('select * from public.fotografia_mese(%L)', m72), '072: senza accesso la fotografia non si legge');
    perform growup_test.deve_fallire('select * from public.fotografie_mie()', '072: senza accesso l''elenco dei mesi non si legge');
    -- il mese in corso non è una fotografia (si vede dal vivo)
    perform growup_test.come(u1);
    perform growup_test.ok((select count(*) from public.fotografia_mese(current_date)) = 0
                           and not exists (select 1 from public.fotografie_mie() where mese >= date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date),
                           '072: il mese in corso non si vede come fotografia');
    -- vale la mappa più recente: A importa lo stesso mese scaricato dopo; la sua parte si aggiorna (Gino non c'è più), il resto no
    perform growup_test.come(u5);
    perform public.salva_mese_passato(m72, (m72 + 20 + time '12:00') at time zone 'Europe/Rome', '{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":61,"vpg":501}',
      '[{"codice":"2000002","nome":"Bruno Mappa","sponsor":"2000001","vpp":41,"vpg":201}]');
    execute 'reset role';
    perform growup_test.ok((select vpp from public.fotografie_mesi where mese = m72 and codice = '2000001') = 61
                           and (select vpp from public.fotografie_mesi where mese = m72 and codice = '2000002') = 41
                           and not exists (select 1 from public.fotografie_mesi where mese = m72 and codice = '7700001')
                           and (select vpp from public.fotografie_mesi where mese = m72 and codice = '1000000') = 120
                           and (select vpp from public.fotografie_mesi where mese = m72 and codice = '2000003') = 30,
                           '072: la mappa più recente di A aggiorna la sua parte, e solo quella');
    -- una mappa scaricata prima non cambia niente
    perform growup_test.come(u1);
    perform public.salva_mese_passato(m72, (m72 + 5 + time '12:00') at time zone 'Europe/Rome', '{"codice":"1000000","nome":"Radice Mappa","vpp":1,"vpg":1}',
      '[{"codice":"2000001","nome":"Anna Vecchia","sponsor":"1000000","vpp":1,"vpg":1},{"codice":"7700001","nome":"Gino Senza App","sponsor":"2000001","vpp":1,"vpg":1}]');
    execute 'reset role';
    perform growup_test.ok((select vpp from public.fotografie_mesi where mese = m72 and codice = '1000000') = 120
                           and (select vpp from public.fotografie_mesi where mese = m72 and codice = '2000001') = 61
                           and not exists (select 1 from public.fotografie_mesi where mese = m72 and codice = '7700001'),
                           '072: una mappa scaricata prima di quella salvata non cambia la fotografia');
    -- il blocco vale anche fuori dall'app: niente modifiche se non dall'import
    perform growup_test.deve_fallire(format('update public.fotografie_mesi set vpp = 1 where mese = %L', m72), '072: il blocco rifiuta ogni modifica fuori dall''import');
    perform growup_test.deve_fallire(format('delete from public.fotografie_mesi where mese = %L', m72), '072: il blocco rifiuta ogni cancellazione fuori dalla pulizia');
    -- dopo 12 mesi si cancella da sola (una riga di 13 mesi fa, scritta come farebbe l'import)
    perform set_config('growup.fotografia', 'si', true);
    insert into public.fotografie_mesi (mese, codice, nome, dati_al) values (v72, '1000000', 'Vecchia', now() - interval '13 months');
    perform set_config('growup.fotografia', '', true);
    n72 := public.pulisci_fotografie();   -- prima la pulizia, poi i controlli (in un «and» l'ordine non è garantito)
    perform growup_test.ok(n72 >= 1 and not exists (select 1 from public.fotografie_mesi where mese = v72)
                           and exists (select 1 from public.fotografie_mesi where mese = m72),
                           '072: dopo 12 mesi la fotografia si cancella da sola, le altre restano');
    -- le app di prima della 072 mandano i mesi passati senza sponsor: niente fotografia, i numeri si salvano come prima
    execute 'reset role';
    k72 := (select coalesce(max(dati_al)::text, '-') || count(*) from public.fotografie_mesi where mese = m71);
    perform growup_test.come(u1);
    perform growup_test.ok(public.salva_mese_passato(m71, now(), '{"codice":"1000000","vpp":5,"vpg":5}', '[{"codice":"2000001","vpp":5,"vpg":5}]') >= 1,
                           '072: i numeri del mese passato si salvano come prima');
    execute 'reset role';
    perform growup_test.ok((select coalesce(max(dati_al)::text, '-') || count(*) from public.fotografie_mesi where mese = m71) = k72,
                           '072: senza sponsor nel file la fotografia non cambia (il file non dice chi sta sotto chi)');
    -- l'import del mese in corso salva anche la sua fotografia (si vedrà a mese chiuso)
    perform growup_test.ok(exists (select 1 from public.fotografie_mesi where mese = date_trunc('month', current_date)::date),
                           '072: anche l''import del mese in corso salva la sua fotografia');
    perform growup_test.ok((select prosrc from pg_proc where oid = 'public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[])'::regprocedure) ~ 'salva_fotografia'
                           and (select prosrc from pg_proc where oid = 'public.salva_mese_passato(date, timestamptz, jsonb, jsonb)'::regprocedure) ~ 'salva_fotografia',
                           '072: tutti e due gli import salvano la fotografia');
  end;

  -- ---- 076: la mappa di un mese chiuso già presente non cambia niente ----
  declare
    mx date := (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '3 months')::date;
    chiusura75 timestamptz;
    prima75 text; dopo75 text; e75 text; n75 int;
    file75 constant jsonb := '[{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":70,"vpg":700}]';
  begin
    chiusura75 := ((mx + interval '1 month')::date + 1 + time '09:00') at time zone 'Europe/Rome';   -- il 2 del mese dopo
    perform growup_test.come(u1);   -- R, admin
    -- una mappa di metà mese, poi la mappa di chiusura: si importa come sempre e sostituisce i numeri
    perform public.salva_mese_passato(mx, (mx + 10 + time '12:00') at time zone 'Europe/Rome',
      '{"codice":"1000000","nome":"Radice Mappa","vpp":10,"vpg":100}', '[{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":5,"vpg":50}]');
    execute 'reset role';
    perform growup_test.ok(not public.mappa_chiusura_presente(r, mx), '076: una mappa di metà mese non è la mappa di chiusura');
    perform growup_test.come(u1);
    perform growup_test.ok(public.salva_mese_passato(mx, chiusura75, '{"codice":"1000000","nome":"Radice Mappa","vpp":20,"vpg":900}', file75) = 2,
                           '076: la mappa di chiusura si importa in qualsiasi giorno dopo la fine del mese');
    execute 'reset role';
    perform growup_test.ok(public.mappa_chiusura_presente(r, mx) and public.mappa_chiusura_presente(a, mx)
                           and (select vpg from public.numeri_mese where partner_id = a and mese = mx) = 700,
                           '076: la mappa di chiusura vale per R e per il suo gruppo');
    -- la fotografia (072), i numeri e gli avvisi prima del secondo import
    prima75 := (select string_agg(concat_ws('|', partner_id, vpp, vpg, percentuale, linee, dati_al, importato_da, aggiornato_il), ',' order by partner_id)
                  from public.numeri_mese where mese = mx)
            || (select coalesce(string_agg(concat_ws('|', codice, nome, sponsor, vpp, vpg, dati_al), ',' order by codice), '') from public.fotografie_mesi where mese = mx)
            || (select count(*) from public.notifiche_eventi)::text;
    -- R importa di nuovo la stessa mappa di chiusura (o un'altra di quel mese): si ferma subito
    perform growup_test.come(u1);
    begin
      perform public.salva_mese_passato(mx, chiusura75, '{"codice":"1000000","nome":"Radice Mappa","vpp":20,"vpg":900}', file75);
      e75 := 'nessun errore';
    exception when others then e75 := sqlerrm;
    end;
    perform growup_test.ok(e75 = 'mappa_gia_presente', '076: la stessa mappa di chiusura importata due volte: «già presente» (' || e75 || ')');
    begin
      perform public.salva_mese_passato(mx, now(), '{"codice":"1000000","nome":"Radice Mappa","vpp":1,"vpg":1}', '[{"codice":"2000001","nome":"Anna Altra","sponsor":"1000000","vpp":1,"vpg":1}]');
      e75 := 'nessun errore';
    exception when others then e75 := sqlerrm;
    end;
    perform growup_test.ok(e75 = 'mappa_gia_presente', '076: anche un file diverso dello stesso mese chiuso non cambia niente (' || e75 || ')');
    begin
      perform public.importa_mappa(mx, chiusura75, '{"codice":"1000000","nome":"Radice Mappa","vpp":20,"vpg":900}', file75, '{}', '{}');
      e75 := 'nessun errore';
    exception when others then e75 := sqlerrm;
    end;
    perform growup_test.ok(e75 = 'mappa_gia_presente', '076: anche importa_mappa si ferma con un mese chiuso già presente (' || e75 || ')');
    -- A importa la sua mappa di chiusura: la sua parte c'è già (dall'import di R)
    perform growup_test.come(u5);
    begin
      perform public.salva_mese_passato(mx, chiusura75 + interval '5 days', '{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":70,"vpg":700}', '[]');
      e75 := 'nessun errore';
    exception when others then e75 := sqlerrm;
    end;
    perform growup_test.ok(e75 = 'mappa_gia_presente', '076: il downline A importa lo stesso mese chiuso: «già presente» (' || e75 || ')');
    perform growup_test.deve_fallire(format('select public.mappa_chiusura_presente(%L, %L)', a, mx), '076: il controllo non si chiama dal telefono');
    execute 'reset role';
    dopo75 := (select string_agg(concat_ws('|', partner_id, vpp, vpg, percentuale, linee, dati_al, importato_da, aggiornato_il), ',' order by partner_id)
                 from public.numeri_mese where mese = mx)
           || (select coalesce(string_agg(concat_ws('|', codice, nome, sponsor, vpp, vpg, dati_al), ',' order by codice), '') from public.fotografie_mesi where mese = mx)
           || (select count(*) from public.notifiche_eventi)::text;
    perform growup_test.ok(dopo75 = prima75, '076: nessun dato cambiato (numeri, fotografia) e nessun avviso in più');
    -- una data finta non blocca i numeri di un altro: la mappa di chiusura di B (dall'admin) non la cambia un partner sopra di
    -- lui, nemmeno con un file che dice di essere più recente; la cambia solo l'import di un admin
    delete from public.numeri_mese where mese = mx and partner_id = a;
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al, importato_da) values (b, mx, 9, 99, chiusura75, r)
      on conflict (partner_id, mese) do update set vpp = 9, vpg = 99, dati_al = chiusura75, importato_da = r;
    perform growup_test.come(u5);   -- A, sopra B
    perform public.salva_mese_passato(mx, now(), '{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":1,"vpg":1}',
      '[{"codice":"2000002","nome":"Bruno Finto","sponsor":"2000001","vpp":1,"vpg":1}]');
    execute 'reset role';
    perform growup_test.ok((select vpg from public.numeri_mese where partner_id = b and mese = mx) = 99
                           and (select importato_da from public.numeri_mese where partner_id = b and mese = mx) = r,
                           '076: un partner non cambia la mappa di chiusura di un downline, nemmeno con una data più recente');
    -- una mappa di chiusura salvata su B da un altro partner (A, non admin): B non resta bloccato, la sua mappa la sostituisce;
    -- dopo, A non la cambia più
    update public.numeri_mese set vpp = 8, vpg = 88, importato_da = a where partner_id = b and mese = mx;
    execute 'reset role';
    perform growup_test.ok(not public.mappa_chiusura_presente(b, mx), '076: una chiusura scritta su B da un altro partner non blocca B');
    perform growup_test.come(u1);   -- B era stato scollegato più su: l'admin gli dà una chiave nuova
    e75 := public.nuova_chiave_per(b);
    perform growup_test.come(u3);
    perform public.entra_con_chiave(e75);
    perform public.salva_mese_passato(mx, chiusura75 + interval '1 day', '{"codice":"2000002","nome":"Bruno Mappa","sponsor":"2000001","vpp":41,"vpg":401}', '[]');
    execute 'reset role';
    perform growup_test.ok((select vpg = 401 and importato_da = b from public.numeri_mese where partner_id = b and mese = mx),
                           '076: B corregge la mappa di chiusura salvata su di lui da un altro partner');
    perform growup_test.come(u5);   -- A ci riprova (la sua riga è già una sua mappa di chiusura: «già presente»)
    begin
      perform public.salva_mese_passato(mx, now(), '{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":1,"vpg":1}',
        '[{"codice":"2000002","nome":"Bruno Finto","sponsor":"2000001","vpp":1,"vpg":1}]');
    exception when others then null;
    end;
    execute 'reset role';
    -- anche togliendo il blocco della sua riga, salva_numero non lascia ad A i numeri di B
    delete from public.numeri_mese where partner_id = a and mese = mx;
    perform growup_test.come(u5);
    perform public.salva_mese_passato(mx, now(), '{"codice":"2000001","nome":"Anna Mappa","sponsor":"1000000","vpp":1,"vpg":1}',
      '[{"codice":"2000002","nome":"Bruno Finto","sponsor":"2000001","vpp":1,"vpg":1}]');
    execute 'reset role';
    perform growup_test.ok((select vpg from public.numeri_mese where partner_id = b and mese = mx) = 401, '076: dopo, A non cambia più i numeri di B');
    perform set_config('growup.fotografia', 'si', true);
    delete from public.fotografie_mesi where mese = mx;
    perform set_config('growup.fotografia', '', true);
    delete from public.numeri_mese where mese = mx;
  end;

  -- ---- punto 5 di Stefano: la mappa del mese appena chiuso importata il 10 del mese dopo, poi di nuovo ----
  declare
    mp date := (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '2 months')::date;   -- «novembre»
    il10 timestamptz;
    prima5 text; dopo5 text; e5 text;
  begin
    il10 := ((mp + interval '1 month')::date + 9 + time '10:00') at time zone 'Europe/Rome';   -- «il 10 dicembre»
    perform growup_test.come(u1);   -- R, admin
    perform public.salva_mese_passato(mp, (mp + 19 + time '10:00') at time zone 'Europe/Rome',
      '{"codice":"1000000","nome":"Radice Mappa","vpp":5,"vpg":50}', '[]');   -- di quel mese c'è solo una mappa di metà mese
    perform public.salva_mese_passato(mp, il10, '{"codice":"1000000","nome":"Radice Mappa","vpp":60,"vpg":600}', '[]');
    execute 'reset role';
    perform growup_test.ok((select vpp = 60 and vpg = 600 and dati_al = il10 from public.numeri_mese where partner_id = r and mese = mp),
                           'punto 5: la mappa di novembre importata il 10 dicembre è accettata e va su novembre');
    perform growup_test.ok(public.mappa_chiusura_presente(r, mp), 'punto 5: è la mappa di chiusura di novembre');
    prima5 := (select string_agg(concat_ws('|', partner_id, mese, vpp, vpg, dati_al, importato_da, aggiornato_il), ',' order by partner_id, mese) from public.numeri_mese)
           || (select coalesce(string_agg(concat_ws('|', codice, vpp, vpg, dati_al), ',' order by codice), '') from public.fotografie_mesi where mese = mp)
           || (select count(*) from public.notifiche_eventi)::text;
    perform growup_test.come(u1);
    begin
      perform public.salva_mese_passato(mp, il10, '{"codice":"1000000","nome":"Radice Mappa","vpp":60,"vpg":600}', '[]');
      e5 := 'nessun errore';
    exception when others then e5 := sqlerrm;
    end;
    execute 'reset role';
    perform growup_test.ok(e5 = 'mappa_gia_presente', 'punto 5: la stessa mappa importata due volte: «già presente» (' || e5 || ')');
    dopo5 := (select string_agg(concat_ws('|', partner_id, mese, vpp, vpg, dati_al, importato_da, aggiornato_il), ',' order by partner_id, mese) from public.numeri_mese)
          || (select coalesce(string_agg(concat_ws('|', codice, vpp, vpg, dati_al), ',' order by codice), '') from public.fotografie_mesi where mese = mp)
          || (select count(*) from public.notifiche_eventi)::text;
    perform growup_test.ok(dopo5 = prima5, 'punto 5: la seconda volta nessuna modifica e nessun avviso ripetuto');
    perform set_config('growup.fotografia', 'si', true);
    delete from public.fotografie_mesi where mese = mp;
    perform set_config('growup.fotografia', '', true);
    delete from public.numeri_mese where mese = mp;
  end;

  -- ---- 073: il primo ordine, deciso una volta sola (la prima mappa con VP dal mese di iscrizione) ----
  declare
    po1 uuid; po2 uuid; po3 uuid; po4 uuid; po5 uuid; po6 uuid;
    un73 constant uuid := '00000000-0000-0000-0000-0000000000e7';
    nn uuid; kn text;
  begin
    execute 'reset role';
    -- persone di prova sotto A, che non usano l'app (codici inventati)
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway, data_iscrizione)
      values ('Primo Promo', a, 'gestito', a, '9107301', '2026-11-27') returning id into po1;
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway, data_iscrizione)
      values ('Primo Sotto', a, 'gestito', a, '9107302', '2026-11-19') returning id into po2;
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway, data_iscrizione)
      values ('Primo Tardi', a, 'gestito', a, '9107303', '2026-10-01') returning id into po3;
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway, data_iscrizione)
      values ('Primo Chiusura', a, 'gestito', a, '9107304', '2026-10-02') returning id into po4;
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway)
      values ('Primo Senza Data', a, 'gestito', a, '9107305') returning id into po5;
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway, data_iscrizione)
      values ('Primo Prima', a, 'gestito', a, '9107306', '2026-11-10') returning id into po6;

    -- ordine a fine mese: la mappa di novembre (scaricata il 1° dicembre) con 51,15 VP, poi dicembre a 0
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po1, '2026-11-01', 51.15, 51.15, '2026-12-01 08:06:52+00');
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po1, '2026-12-01', 0, 0, '2026-12-04 07:22:06+00');
    perform growup_test.ok((select mese = '2026-11-01' and vpp = 51.15 and dati_al = '2026-12-01 08:06:52+00' from public.primi_ordini where partner_id = po1),
                           '073: la prima mappa con VP si salva (mese, VP e data della mappa)');
    perform growup_test.ok(public.primo_ordine_esito(po1, '2026-12-04') = 'promozione',
                           '073: 51,15 VP nella mappa di novembre: promozione, anche se dicembre riparte da 0');
    -- un'altra mappa di novembre, più recente e con più VP: non conta più
    update public.numeri_mese set vpp = 80, dati_al = '2026-12-03 10:00+00' where partner_id = po1 and mese = '2026-11-01';
    perform growup_test.ok((select vpp = 51.15 and dati_al = '2026-12-01 08:06:52+00' from public.primi_ordini where partner_id = po1),
                           '073: più mappe nello stesso mese: resta la prima vista');

    -- sotto i 50: novembre a 0, dicembre 15,17; poi dicembre a 60 e gennaio a 70: resta «sotto»
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po2, '2026-11-01', 0, 0, '2026-12-01 08:06:52+00');
    perform growup_test.ok(not exists (select 1 from public.primi_ordini where partner_id = po2), '073: una mappa a 0 VP non è il primo ordine');
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po2, '2026-12-01', 15.17, 15.17, '2026-12-04 07:22:06+00');
    perform growup_test.ok(public.primo_ordine_esito(po2, '2026-12-04') = 'sotto', '073: 15,17 VP entro i 30 giorni: sotto i 50');
    update public.numeri_mese set vpp = 60, dati_al = '2026-12-12 09:00+00' where partner_id = po2 and mese = '2026-12-01';
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po2, '2027-01-01', 70, 70, '2027-01-10 09:00+00');
    perform growup_test.ok((select vpp from public.primi_ordini where partner_id = po2) = 15.17
                           and public.primo_ordine_esito(po2, '2027-01-15') = 'sotto',
                           '073: le mappe dopo (60 e 70 VP) non cambiano l''esito: resta sotto i 50');

    -- nessun ordine: il giorno 30 si aspetta ancora, il giorno 31 «non fatto»; l'ordine al giorno 40 non cambia l'esito
    perform growup_test.ok(public.primo_ordine_esito(po3, '2026-10-31') = 'attesa', '073: il giorno 30 senza mappa con VP: ancora in attesa');
    perform growup_test.ok(public.primo_ordine_esito(po3, '2026-11-01') = 'non_fatto', '073: il giorno 31 senza mappa con VP: non fatto');
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po3, '2026-11-01', 60, 60, '2026-11-10 09:00+00');
    perform growup_test.ok(exists (select 1 from public.primi_ordini where partner_id = po3)
                           and public.primo_ordine_esito(po3, '2026-11-10') = 'non_fatto',
                           '073: il primo ordine al giorno 40 si salva, ma l''esito resta «non fatto»');

    -- la mappa di ottobre scaricata il 2 novembre (giorno 31) conta come 31 ottobre (giorno 29): promozione
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po4, '2026-10-01', 55, 55, '2026-11-02 08:00+00');
    perform growup_test.ok(public.giorno_primo_ordine('2026-10-01', '2026-11-02 08:00+00') = '2026-10-31'
                           and public.primo_ordine_esito(po4, '2026-11-05') = 'promozione',
                           '073: la mappa del 1°-5 del mese con i dati del mese prima conta nel suo mese');

    -- la data di iscrizione arriva dopo la mappa: il primo ordine si cerca allora
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po5, '2026-11-01', 40, 40, '2026-11-20 08:00+00');
    perform growup_test.ok(public.primo_ordine_esito(po5) is null, '073: senza data di iscrizione nessun esito');
    update public.partners set data_iscrizione = '2026-11-05' where id = po5;
    perform growup_test.ok((select vpp from public.primi_ordini where partner_id = po5) = 40
                           and public.primo_ordine_esito(po5, '2026-11-25') = 'sotto', '073: con la data di iscrizione il primo ordine c''è e ha il suo esito');
    -- la data di iscrizione arriva dopo una mappa di un mese prima: quel primo ordine non vale, si cerca dal nuovo mese
    update public.partners set data_iscrizione = '2026-12-02' where id = po5;
    perform growup_test.ok(not exists (select 1 from public.primi_ordini where partner_id = po5), '073: un primo ordine salvato prima del mese di iscrizione si toglie');
    -- una mappa di prima del mese di iscrizione non conta
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po6, '2026-10-01', 30, 30, '2026-10-20 08:00+00');
    perform growup_test.ok(not exists (select 1 from public.primi_ordini where partner_id = po6), '073: una mappa prima del mese di iscrizione non conta');
    -- la data di iscrizione cambia a un mese dopo il primo ordine salvato: si ricalcola
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (po6, '2026-11-01', 20, 20, '2026-11-20 08:00+00'),
      (po6, '2026-12-01', 90, 90, '2026-12-03 08:00+00');
    update public.partners set data_iscrizione = '2026-12-01' where id = po6;
    perform growup_test.ok((select mese = '2026-12-01' and vpp = 90 from public.primi_ordini where partner_id = po6),
                           '073: con la data di iscrizione spostata dopo, il primo ordine si ricalcola');

    -- chi la legge: R e A sì, C (un'altra linea) no; nessuno la scrive dal telefono, l'esito non si chiama dal telefono
    perform growup_test.come(u5);
    perform growup_test.ok((select count(*) from public.primi_ordini where partner_id in (po1, po2, po3)) = 3, '073: A legge il primo ordine del suo gruppo');
    perform growup_test.deve_fallire(format('update public.primi_ordini set vpp = 99 where partner_id = %L', po2), '073: nessuno cambia il primo ordine dall''app');
    perform growup_test.deve_fallire(format('delete from public.primi_ordini where partner_id = %L', po2), '073: nessuno cancella il primo ordine dall''app');
    perform growup_test.deve_fallire(format('insert into public.primi_ordini (partner_id, mese, vpp, dati_al) values (%L, %L, 5, now())', a, '2026-11-01'),
                                     '073: nessuno aggiunge un primo ordine dall''app');
    perform growup_test.deve_fallire(format('select public.salva_primo_ordine(%L)', po2), '073: il salvataggio non si chiama dal telefono');
    perform growup_test.deve_fallire(format('select public.primo_ordine_esito(%L)', po2), '073: l''esito non si chiama dal telefono');
    perform growup_test.come(u1);
    perform growup_test.ok((select count(*) from public.primi_ordini where partner_id in (po1, po2, po3)) = 3, '073: R (sopra A) lo legge');
    perform growup_test.deve_fallire(format('update public.primi_ordini set vpp = 99 where partner_id = %L', po2), '073: nemmeno l''admin lo cambia dall''app');
    perform growup_test.come(u4);
    perform growup_test.ok(not exists (select 1 from public.primi_ordini where partner_id in (po1, po2, po3, po4, po5, po6)),
                           '073: C, un''altra linea, non vede il primo ordine del gruppo di A');
    -- un telefono anonimo non collegato a un profilo non vede niente; senza accesso si rifiuta
    execute 'reset role';
    insert into auth.users (id, aud, role) values ('00000000-0000-0000-0000-0000000000e8', 'authenticated', 'authenticated');
    perform growup_test.come('00000000-0000-0000-0000-0000000000e8');
    perform growup_test.ok(public.my_partner_id() is null and (select count(*) from public.primi_ordini) = 0,
                           '073: un telefono non collegato non vede nessun primo ordine');
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select * from public.primi_ordini', '073: senza accesso la tabella non si legge');

    -- l'avviso della fase 3 sotto i 50: niente complimento; partenze() dà i VP del primo ordine salvato
    execute 'reset role';
    insert into auth.users (id, aud, role) values (un73, 'authenticated', 'authenticated');
    kn := growup_test.invito(a, 'Nuovo Sotto', '8000073');
    perform growup_test.come(un73);
    nn := (public.entra_con_invito(kn)->'profilo'->>'id')::uuid;
    execute 'reset role';
    update public.partners set data_iscrizione = current_date - 3 where id = nn;   -- la data arriva dalla mappa
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (nn, date_trunc('month', current_date)::date, 15, 15, now());
    update public.numeri_mese set vpp = 60 where partner_id = nn;
    perform public.avvisa_primi_ordini();
    perform growup_test.ok((select corpo from public.notifiche_eventi where partner_id = a and chiave = 'fase3-' || nn)
                             = 'Una persona che hai invitato ha fatto il primo ordine.',
                           '073: fase 3 con il primo ordine sotto i 50: l''avviso senza complimento');
    perform growup_test.come(u5);
    perform growup_test.ok((select vp_dal_ingresso from public.partenze() where id = nn) = 15,
                           '073: partenze() dà i VP del primo ordine salvato (15), non della mappa più recente (60)');
  end;

  -- ---- 074: il primo ordine lo vedono la persona e la sua upline nella mappa, mai chi l'ha invitata da un'altra linea ----
  declare
    xl uuid;
  begin
    execute 'reset role';
    -- una persona entrata con il link di C e messa dalla mappa sotto A (un'altra linea): codice inventato
    insert into public.partners (nome, sponsor_id, stato, creato_da, codice_amway, data_iscrizione, invitato_da, privacy_accettata_il, confermato_il)
      values ('Invitato Altra Linea', c, 'attivo', c, '9107401', current_date - 3, c, now(), now()) returning id into xl;
    update public.partners set sponsor_id = a where id = xl;   -- l'import della mappa la mette sotto A
    perform growup_test.ok((select invitato_da from public.partners where id = xl) = c, '074: resta segnato chi l''ha invitata');
    -- prima della mappa: l'ordine confermato in attesa lo sa solo la sua upline
    insert into public.ordini_personali (proprietario, stato, data, vp, confermato_il) values (xl, 'confermato', current_date, 20, now());
    perform growup_test.come(u4);   -- C
    perform growup_test.ok(not exists (select 1 from public.ordini_in_attesa() oa where oa.id = xl),
                           '074: C non sa dell''ordine in attesa di chi è in un''altra linea');
    perform growup_test.come(u5);   -- A
    perform growup_test.ok(exists (select 1 from public.ordini_in_attesa(xl)), '074: A, sopra di lei, sa dell''ordine in attesa');
    execute 'reset role';
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (xl, date_trunc('month', current_date)::date, 20, 20, now());
    perform growup_test.ok(exists (select 1 from public.primi_ordini where partner_id = xl), '074: il primo ordine si salva');
    perform public.avvisa_primi_ordini();
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where partner_id = c and chiave = 'fase3-' || xl),
                           '074: chi ha invitato da un''altra linea non riceve l''avviso del primo ordine');
    perform growup_test.ok(exists (select 1 from public.notifiche_eventi where partner_id = a and chiave = 'fase3-' || xl),
                           '074: lo sponsor nella mappa riceve l''avviso del primo ordine');
    perform growup_test.come(u4);   -- C
    perform growup_test.ok(not exists (select 1 from public.primi_ordini where partner_id = xl),
                           '074: C, che l''ha invitata ma è in un''altra linea, non vede il primo ordine');
    perform growup_test.ok((select vp_dal_ingresso is null and altra_linea from public.partenze() where id = xl),
                           '074: partenze() a C: niente VP del primo ordine, «altra linea»');
    perform growup_test.come(u5);   -- A, lo sponsor nella mappa
    perform growup_test.ok(exists (select 1 from public.primi_ordini where partner_id = xl), '074: A, sopra di lei nella mappa, vede il primo ordine');
    perform growup_test.ok((select vp_dal_ingresso = 20 and not altra_linea from public.partenze(xl)), '074: partenze() ad A: i VP del primo ordine');
    perform growup_test.come(u1);   -- R, più su
    perform growup_test.ok(exists (select 1 from public.primi_ordini where partner_id = xl), '074: R, più su nella upline, vede il primo ordine');
    perform growup_test.come(u3);   -- B: sotto A, ma non sopra di lei
    perform growup_test.ok(not exists (select 1 from public.primi_ordini where partner_id = xl), '074: chi non è sopra di lei nella mappa non vede il primo ordine');
    perform growup_test.come(null);
    perform growup_test.deve_fallire(format('select public.vedo_primo_ordine(%L)', xl), '074: anon non chiede');
  end;

  -- ---- 079: la data di iscrizione solo dalla mappa; il percorso lo decide la qualifica dichiarata ----
  declare
    si uuid[]; no uuid[];
  begin
    execute 'reset role';
    perform growup_test.ok(not has_column_privilege('authenticated', 'public.partners', 'data_iscrizione', 'update'),
                           '079: nessuno ha il permesso di cambiare la data di iscrizione');
    perform growup_test.ok((select not public.inizia_nuovo(p) and not public.in_percorso(p) from public.partners p where id = b),
                           '079: chi dichiara una qualifica (Path to Bronze) non ha il percorso di partenza');
    perform growup_test.ok((select not public.inizia_nuovo(p) and not public.in_percorso(p) from public.partners p where id = c),
                           '079: chi dichiara una percentuale (9%) non ha il percorso di partenza');
    update public.partners set data_iscrizione = date '2012-03-04' where id = a;   -- iscritta da anni secondo la mappa
    perform growup_test.ok((select public.inizia_nuovo(p) and public.in_percorso(p) = (p.partenza_completata_il is null)
                              from public.partners p where id = a),
                           '079: chi sceglie «Inizio» ha il percorso, qualunque sia la data della mappa');
    perform growup_test.come(u2);   -- A: chi ha invitato
    select array_agg(id) filter (where inizia_nuovo), array_agg(id) filter (where not inizia_nuovo) into si, no from public.partenze();
    execute 'reset role';
    perform growup_test.ok(b = any(no) and not exists (select 1 from public.partners p where p.id = any(coalesce(si, '{}') || coalesce(no, '{}'))
                                                         and public.inizia_nuovo(p) <> (p.id = any(coalesce(si, '{}')))),
                           '079: partenze() dà allo sponsor la stessa regola (inizia_nuovo)');
  end;

  -- ---- 081: via il collegamento tra la Lista e gli inviti (la 080 non c'è più) ----
  declare
    g81 uuid; inv81 jsonb;
  begin
    execute 'reset role';
    perform growup_test.ok(to_regprocedure('public.lista_partner()') is null
                           and to_regprocedure('public.crea_invito(text,text,uuid)') is null
                           and not exists (select 1 from information_schema.columns
                                            where table_schema = 'public' and table_name = 'inviti' and column_name = 'persona_id'),
                           '081: niente lista_partner(), niente crea_invito con il contatto, niente inviti.persona_id');
    perform growup_test.ok(has_function_privilege('authenticated', 'public.crea_invito(text,text)', 'execute')
                           and not has_function_privilege('anon', 'public.crea_invito(text,text)', 'execute'),
                           '081: crea_invito(nome, codice) solo per chi è entrato');
    -- una persona della mappa nella downline di A: A la invita con nome e codice, come dalla scheda del Gruppo
    insert into public.partners (nome, sponsor_id, stato, gestore_id, creato_da, codice_amway, mappa_mese, data_iscrizione, confermato_il)
      values ('Lia Mappa', a, 'gestito', a, a, '8800811', date_trunc('month', current_date)::date, date '2026-11-15', now()) returning id into g81;
    insert into public.partners (nome, sponsor_id, stato, gestore_id, creato_da, codice_amway, mappa_mese, data_iscrizione, confermato_il)
      values ('Altra Linea', c, 'gestito', c, c, '8800819', date_trunc('month', current_date)::date, date '2026-11-20', now());
    perform growup_test.come(u2);   -- A
    inv81 := public.crea_invito('Lia Mappa', '8800811');
    perform growup_test.ok(inv81 ? 'codice' and exists (select 1 from public.inviti where creato_da = a and codice_amway = '8800811'),
                           '081: A invita una persona della sua downline nella mappa');
    perform growup_test.deve_fallire(format('select public.crea_invito(%L, %L)', 'Altra', '8800819'),
                                     '081: un codice di un''altra linea non si invita');
    perform growup_test.come(null);
    perform growup_test.deve_fallire(format('select public.crea_invito(%L, %L)', 'Lia', '8800811'), '081: anon non invita');
    execute 'reset role';
  end;

  -- ---- 082: «I miei nuovi» (chi seguo come nuovo e i passi segnati a mano) ----
  declare
    g82 uuid; l82 uuid;
  begin
    execute 'reset role';
    insert into public.partners (nome, sponsor_id, stato, gestore_id, creato_da, codice_amway, mappa_mese, data_iscrizione, confermato_il)
      values ('Nuovo Mappa', a, 'gestito', a, a, '8800821', date_trunc('month', current_date)::date, current_date - 3, now()) returning id into g82;
    insert into public.partners (nome, sponsor_id, stato, gestore_id, creato_da, codice_amway, mappa_mese, data_iscrizione, confermato_il)
      values ('Altra Linea Nuovo', c, 'gestito', c, c, '8800829', date_trunc('month', current_date)::date, current_date - 3, now()) returning id into l82;
    perform growup_test.come(u2);   -- A
    insert into public.nuovi_seguiti (partner_id) values (g82);
    insert into public.nuovi_seguiti (partner_id) values (b);
    perform growup_test.ok((select count(*) from public.nuovi_seguiti) = 2 and (select seguito_da from public.nuovi_seguiti where partner_id = g82) = a,
                           '082: A segue una persona della mappa e una della sua downline (le righe sono sue)');
    update public.nuovi_seguiti set perche = current_date, incontro = current_date + 2, lista = current_date where partner_id = g82;
    perform growup_test.ok((select perche = current_date and incontro = current_date + 2 from public.nuovi_seguiti where partner_id = g82),
                           '082: A segna i passi a mano e fissa l''incontro');
    perform growup_test.deve_fallire(format('insert into public.nuovi_seguiti (partner_id) values (%L)', r), '082: l''upline non si segue');
    perform growup_test.deve_fallire(format('insert into public.nuovi_seguiti (partner_id) values (%L)', a), '082: sé stessi non si segue');
    perform growup_test.deve_fallire(format('insert into public.nuovi_seguiti (partner_id) values (%L)', l82), '082: un''altra linea non si segue');
    perform growup_test.deve_fallire(format('insert into public.nuovi_seguiti (seguito_da, partner_id) values (%L, %L)', b, g82),
                                     '082: non si scrive una riga a nome di un altro');
    perform growup_test.deve_fallire(format('update public.nuovi_seguiti set seguito_da = %L', b), '082: chi segue non si cambia');
    update public.nuovi_seguiti set tolto_il = now() where partner_id = b;
    perform growup_test.ok((select tolto_il is not null from public.nuovi_seguiti where partner_id = b), '082: × «Non lo seguo più»: la riga resta, tolta');
    perform growup_test.come(u3);   -- B: non vede le righe di A, neanche la sua
    perform growup_test.ok(not exists (select 1 from public.nuovi_seguiti), '082: la persona seguita non vede chi la segue né i passi');
    perform growup_test.ok(growup_test.righe(format('update public.nuovi_seguiti set perche = null where partner_id = %L', g82)) = 0,
                           '082: B non cambia i passi di A');
    perform growup_test.come(u1);   -- R, upline di A
    perform growup_test.ok(not exists (select 1 from public.nuovi_seguiti where seguito_da = a), '082: l''upline non vede chi segue A');
    insert into public.nuovi_seguiti (partner_id) values (g82);
    perform growup_test.ok((select count(*) from public.nuovi_seguiti) = 1 and (select perche from public.nuovi_seguiti) is null,
                           '082: R segue la stessa persona con i suoi passi, separati da quelli di A');
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select * from public.nuovi_seguiti', '082: anon non legge');
    execute 'reset role';
  end;

  -- ---- 083: «Ha pagato l'iscrizione» (segno a mano di sponsor e upline; primi_ordini non si tocca) ----
  declare
    g83 uuid; l83 uuid; n83 uuid; un83 constant uuid := '00000000-0000-0000-0000-000000008303'; k83 text;
  begin
    execute 'reset role';
    insert into public.partners (nome, sponsor_id, stato, gestore_id, creato_da, codice_amway, mappa_mese, data_iscrizione, confermato_il)
      values ('Nuovo Pagato', a, 'gestito', a, a, '8800831', date_trunc('month', current_date)::date, current_date - 3, now()) returning id into g83;
    insert into public.partners (nome, sponsor_id, stato, gestore_id, creato_da, codice_amway, mappa_mese, data_iscrizione, confermato_il)
      values ('Altra Linea Pagato', c, 'gestito', c, c, '8800839', date_trunc('month', current_date)::date, current_date - 3, now()) returning id into l83;
    perform growup_test.ok(public.primo_ordine_esito(g83) = 'attesa', '083: senza segno l''esito è quello della mappa');
    perform growup_test.come(u2);   -- A, sponsor di g83
    insert into public.iscrizioni_pagate (partner_id) values (g83);
    perform growup_test.ok((select segnata_da = a and segnata_il is not null from public.iscrizioni_pagate where partner_id = g83),
                           '083: lo sponsor segna l''iscrizione pagata; chi e quando li mette il database');
    perform growup_test.deve_fallire(format('insert into public.iscrizioni_pagate (partner_id, segnata_da) values (%L, %L)', b, r),
                                     '083: chi segna non si sceglie');
    perform growup_test.deve_fallire(format('insert into public.iscrizioni_pagate (partner_id, segnata_il) values (%L, now() - interval ''9 days'')', b),
                                     '083: il giorno non si sceglie');
    perform growup_test.deve_fallire(format('insert into public.iscrizioni_pagate (partner_id) values (%L)', a), '083: non su sé stessi');
    perform growup_test.deve_fallire(format('insert into public.iscrizioni_pagate (partner_id) values (%L)', r), '083: non sull''upline');
    perform growup_test.deve_fallire(format('insert into public.iscrizioni_pagate (partner_id) values (%L)', l83), '083: non su un''altra linea');
    perform growup_test.deve_fallire(format('update public.iscrizioni_pagate set segnata_da = %L where partner_id = %L', r, g83), '083: nessuna modifica');
    perform growup_test.ok(not exists (select 1 from public.primi_ordini where partner_id = g83), '083: primi_ordini non cambia');
    execute 'reset role';
    perform growup_test.ok(public.primo_ordine_esito(g83) = 'pagata', '083: con il segno l''esito è «pagata»');
    perform growup_test.come(u1);   -- R, upline: vede e annulla
    perform growup_test.ok(exists (select 1 from public.iscrizioni_pagate where partner_id = g83), '083: l''upline lo vede');
    perform growup_test.ok(growup_test.righe(format('delete from public.iscrizioni_pagate where partner_id = %L', g83)) = 1,
                           '083: l''upline annulla');
    execute 'reset role';
    perform growup_test.ok(public.primo_ordine_esito(g83) = 'attesa', '083: annullato torna l''esito della mappa');
    perform growup_test.come(u1);
    insert into public.iscrizioni_pagate (partner_id) values (g83);   -- anche l'upline lo segna
    perform growup_test.ok((select segnata_da from public.iscrizioni_pagate where partner_id = g83) = r, '083: segnato dall''upline');
    perform growup_test.come(u4);   -- C, un'altra linea
    perform growup_test.ok(not exists (select 1 from public.iscrizioni_pagate where partner_id = g83), '083: un''altra linea non lo vede');
    perform growup_test.ok(growup_test.righe(format('delete from public.iscrizioni_pagate where partner_id = %L', g83)) = 0,
                           '083: un''altra linea non lo annulla');
    perform growup_test.come(u3);   -- B, sotto A ma non sopra g83
    perform growup_test.ok(not exists (select 1 from public.iscrizioni_pagate where partner_id = g83), '083: chi non è upline non lo vede');
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select * from public.iscrizioni_pagate', '083: anon non legge');
    perform growup_test.deve_fallire(format('insert into public.iscrizioni_pagate (partner_id) values (%L)', g83), '083: anon non scrive');

    -- la persona lo vede e non lo toglie; con il primo ordine l'avviso della fase 3 è senza complimento
    execute 'reset role';
    insert into auth.users (id, aud, role) values (un83, 'authenticated', 'authenticated');
    k83 := growup_test.invito(a, 'Nuovo Pagato App', '8000083');
    perform growup_test.come(un83);
    n83 := (public.entra_con_invito(k83)->'profilo'->>'id')::uuid;
    execute 'reset role';
    update public.partners set data_iscrizione = current_date - 3, confermato_il = now(), mappa_mese = date_trunc('month', current_date)::date where id = n83;   -- arriva la mappa
    perform growup_test.come(u2);
    insert into public.iscrizioni_pagate (partner_id) values (n83);
    perform growup_test.come(un83);
    perform growup_test.ok(exists (select 1 from public.iscrizioni_pagate where partner_id = n83), '083: la persona vede il suo segno');
    perform growup_test.ok(growup_test.righe(format('delete from public.iscrizioni_pagate where partner_id = %L', n83)) = 0,
                           '083: la persona non lo toglie');
    perform growup_test.deve_fallire(format('insert into public.iscrizioni_pagate (partner_id) values (%L)', n83), '083: la persona non lo segna');
    execute 'reset role';
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, dati_al) values (n83, date_trunc('month', current_date)::date, 80, 80, now());
    perform public.avvisa_primi_ordini();
    perform growup_test.ok((select corpo from public.notifiche_eventi where partner_id = a and chiave = 'fase3-' || n83)
                             = 'Una persona che hai invitato ha fatto il primo ordine.',
                           '083: primo ordine con 80 VP e iscrizione pagata: l''avviso senza complimento');
    perform growup_test.ok((select vpp from public.primi_ordini where partner_id = n83) = 80, '083: il primo ordine lo salva la mappa come sempre');
    perform growup_test.come(un83);
    perform growup_test.deve_fallire(format('select public.primo_ordine_esito(%L)', n83), '083: l''esito non si chiama dal telefono');
    execute 'reset role';
  end;

  -- ---- 084: «Il suo perché» per chi non usa l'app (la nota la vede solo chi l'ha scritta) ----
  declare
    g84 uuid;
  begin
    execute 'reset role';
    insert into public.partners (nome, sponsor_id, stato, gestore_id, creato_da, codice_amway, mappa_mese, data_iscrizione, confermato_il)
      values ('Nuovo Perche', a, 'gestito', a, a, '8800841', date_trunc('month', current_date)::date, current_date - 3, now()) returning id into g84;
    perform growup_test.come(u2);   -- A, lo sponsor, lo segue
    insert into public.nuovi_seguiti (partner_id) values (g84);
    update public.nuovi_seguiti set perche = current_date - 1, perche_nota = 'Nota di prova sul suo perche' where partner_id = g84;
    perform growup_test.ok((select perche = current_date - 1 and perche_nota = 'Nota di prova sul suo perche' from public.nuovi_seguiti where partner_id = g84),
                           '084: chi segue segna «Ne avete parlato» con la data e la nota');
    perform growup_test.deve_fallire(format('update public.nuovi_seguiti set perche_nota = %L where partner_id = %L', repeat('x', 301), g84),
                                     '084: la nota ha al massimo 300 caratteri');
    update public.nuovi_seguiti set perche_nota = repeat('y', 300) where partner_id = g84;
    perform growup_test.ok((select char_length(perche_nota) = 300 from public.nuovi_seguiti where partner_id = g84), '084: 300 caratteri vanno bene');
    perform growup_test.deve_fallire(format('update public.nuovi_seguiti set perche = null where partner_id = %L', g84),
                                     '084: senza il segno la nota non resta (si toglie insieme)');
    update public.nuovi_seguiti set perche = null, perche_nota = null where partner_id = g84;
    perform growup_test.ok((select perche is null and perche_nota is null from public.nuovi_seguiti where partner_id = g84), '084: togliendo il segno si toglie anche la nota');
    update public.nuovi_seguiti set perche = current_date, perche_nota = 'Nota di prova sul suo perche' where partner_id = g84;
    perform growup_test.come(u1);   -- R, upline di A (e admin)
    perform growup_test.ok(not exists (select 1 from public.nuovi_seguiti where perche_nota is not null), '084: l''upline non vede la nota');
    insert into public.nuovi_seguiti (partner_id) values (g84);
    perform growup_test.ok((select perche_nota from public.nuovi_seguiti where partner_id = g84) is null,
                           '084: un altro che segue la stessa persona non vede la nota (ha la sua riga, vuota)');
    perform growup_test.ok(position('Nota di prova' in public.copia_dati()::text) = 0, '084: la nota non va nella copia dei dati');
    perform growup_test.come(u3);   -- B, nella downline di A
    perform growup_test.ok(not exists (select 1 from public.nuovi_seguiti where perche_nota is not null), '084: la downline non vede la nota');
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select perche_nota from public.nuovi_seguiti', '084: anon non legge');
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where position('Nota di prova' in coalesce(titolo, '') || coalesce(corpo, '')) > 0),
                           '084: la nota non va negli avvisi');
    delete from public.partners where id = g84;
    perform growup_test.ok(not exists (select 1 from public.nuovi_seguiti where partner_id = g84), '084: se la persona esce dall''app la nota si cancella con lei');
  end;

  -- ---- 085: i «Fatto» della scheda Oggi nel database (righe solo di chi segna) ----
  declare
    m85 text := 'percentuale-21-' || to_char(current_date, 'YYYY-MM');
  begin
    perform growup_test.come(u2);   -- A segna B (la sua downline)
    insert into public.oggi_fatti (partner_id, motivo, giorno) values (b, 'fermo', current_date);
    insert into public.oggi_fatti (partner_id, motivo, cosa, giorno) values (b, m85, 'visto', current_date - 2);
    perform growup_test.ok((select count(*) from public.oggi_fatti) = 2 and (select segnato_da from public.oggi_fatti where motivo = 'fermo') = a,
                           '085: A segna Fatto e il giorno di un complimento (le righe sono sue)');
    update public.oggi_fatti set giorno = current_date + 1 where partner_id = b and motivo = 'fermo';
    perform growup_test.ok((select giorno from public.oggi_fatti where motivo = 'fermo') = current_date + 1, '085: A cambia il giorno del suo Fatto');
    perform growup_test.deve_fallire(format('insert into public.oggi_fatti (partner_id, motivo, giorno) values (%L, %L, current_date)', b, 'Mario Rossi'),
                                     '085: nel motivo niente nomi né testo libero (solo l''elenco fisso)');
    perform growup_test.deve_fallire(format('insert into public.oggi_fatti (partner_id, motivo, cosa, giorno) values (%L, %L, %L, current_date)', b, 'ordine', 'nota'),
                                     '085: la cosa è solo «fatto» o «visto»');
    perform growup_test.deve_fallire(format('insert into public.oggi_fatti (partner_id, motivo, giorno) values (%L, %L, current_date)', r, 'fermo'), '085: l''upline non si segna');
    perform growup_test.deve_fallire(format('insert into public.oggi_fatti (partner_id, motivo, giorno) values (%L, %L, current_date)', a, 'fermo'), '085: sé stessi non si segna');
    perform growup_test.deve_fallire(format('insert into public.oggi_fatti (partner_id, motivo, giorno) values (%L, %L, current_date)', c, 'fermo'), '085: un''altra linea non si segna');
    perform growup_test.deve_fallire(format('insert into public.oggi_fatti (segnato_da, partner_id, motivo, giorno) values (%L, %L, %L, current_date)', r, b, 'ordine'),
                                     '085: non si scrive una riga a nome di un altro');
    perform growup_test.deve_fallire(format('update public.oggi_fatti set segnato_da = %L', r), '085: chi ha segnato non si cambia');
    perform growup_test.deve_fallire(format('update public.oggi_fatti set partner_id = %L', b), '085: la persona non si cambia');
    perform growup_test.deve_fallire(format('update public.oggi_fatti set motivo = %L', 'ordine'), '085: il motivo non si cambia');
    perform growup_test.come(u5);   -- A dal secondo telefono
    perform growup_test.ok((select count(*) from public.oggi_fatti) = 2, '085: dall''altro telefono A ritrova i suoi Fatto');
    perform growup_test.come(u3);   -- B, la persona segnata
    perform growup_test.ok(not exists (select 1 from public.oggi_fatti), '085: la persona non vede i Fatto su di lei');
    perform growup_test.ok(growup_test.righe('delete from public.oggi_fatti') = 0, '085: la persona non li cancella');
    perform growup_test.come(u1);   -- R, upline di A (e admin)
    perform growup_test.ok(not exists (select 1 from public.oggi_fatti), '085: l''upline non vede i Fatto di A');
    perform growup_test.ok(growup_test.righe(format('update public.oggi_fatti set giorno = current_date where segnato_da = %L', a)) = 0,
                           '085: l''upline non cambia i Fatto di A');
    insert into public.oggi_fatti (partner_id, motivo, giorno) values (b, 'fermo', current_date);
    perform growup_test.ok((select count(*) from public.oggi_fatti) = 1, '085: R segna la stessa persona con i suoi Fatto, separati da quelli di A');
    perform growup_test.ok(position('oggi_fatti' in public.copia_dati()::text) = 0, '085: i Fatto non vanno nella copia dei dati');
    perform growup_test.come(u4);   -- C, un'altra linea
    perform growup_test.ok(not exists (select 1 from public.oggi_fatti), '085: un''altra linea non vede niente');
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select * from public.oggi_fatti', '085: anon non legge');
    perform growup_test.deve_fallire(format('insert into public.oggi_fatti (partner_id, motivo, giorno) values (%L, %L, current_date)', b, 'fermo'), '085: anon non scrive');
    perform growup_test.come(u2);
    perform growup_test.ok(growup_test.righe(format('delete from public.oggi_fatti where partner_id = %L and motivo = %L', b, 'fermo')) = 1,
                           '085: A annulla il suo Fatto (Annulla)');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.oggi_fatti where partner_id = b) = 2, '085: l''annullo di A non tocca il Fatto di R');
  end;

  -- ---- 086: la qualifica di un mese solo dalla mappa (percentuale della mappa e parametri di struttura) ----
  declare
    m86 date := (date_trunc('month', current_date) - interval '2 months')::date;
    x86 uuid := (select id from public.partners where codice_amway = '3000002');
    tre jsonb := '[{"codice":"9100001","vpg":900},{"codice":"9100002","vpg":700},{"codice":"9100003","vpg":250}]';
  begin
    execute 'reset role';
    perform growup_test.ok(public.qualifica_mappa(b, 12, 120, 2600, tre, m86) = 'foundation_12', '086: 12% con 100 VP personali e 3 linee da 200: Bronze Foundation 12%');
    perform growup_test.ok(public.qualifica_mappa(b, 12, 80, 2600, tre, m86) is null, '086: 12% senza i 100 VP personali: solo 12%');
    perform growup_test.ok(public.qualifica_mappa(b, 12, 120, 2600, '[{"vpg":900},{"vpg":700},{"vpg":150}]', m86) is null, '086: 12% con 2 linee da 200: solo 12%');
    perform growup_test.ok(public.qualifica_mappa(b, 9, 120, 1500, tre, m86) = 'foundation_9', '086: 9% con la struttura: Bronze Foundation 9%');
    perform growup_test.ok(public.qualifica_mappa(b, 18, 250, 7500, '[{"vpg":2000},{"vpg":900},{"vpg":650}]', m86) = 'builder_18', '086: 18% con 200 VP e 3 linee da 600: Bronze Builder 18%');
    perform growup_test.ok(public.qualifica_mappa(b, 15, 250, 4500, '[{"vpg":2000},{"vpg":900},{"vpg":500}]', m86) is null, '086: 15% con 2 linee da 600: solo 15%');
    perform growup_test.ok(public.qualifica_mappa(b, 6, 120, 700, tre, m86) is null and public.qualifica_mappa(b, null, 120, 2600, tre, m86) is null,
                           '086: sotto il 9% o senza percentuale: nessun nome');
    perform growup_test.ok(public.qualifica_mappa(b, 21, 0, 9200, tre, m86) = 'argento', '086: 21% senza linee al 21% (10.000 VP propri): Argento');
    -- una linea al 21% (3000002) nel mese m86
    delete from public.numeri_mese where mese = m86 and partner_id = x86;
    insert into public.numeri_mese (partner_id, mese, vpg, percentuale, dati_al) values (x86, m86, 9000, 21, now());
    perform growup_test.ok(public.qualifica_mappa(b, 21, 100, 12000, '[{"codice":"3000002","vpg":9000}]', m86) is null,
                           '086: 21% con una linea al 21% e 3.000 VP rimanenti: solo 21%');
    perform growup_test.ok(public.qualifica_mappa(b, 21, 100, 12000, '[{"codice":"3000002","vpg":7000}]', m86) = 'argento',
                           '086: 21% con una linea al 21% e 5.000 VP rimanenti: Argento');
    perform growup_test.ok(public.qualifica_mappa(b, 21, 100, 12000, '[{"codice":"3000002","vpg":7000}]', (m86 - interval '1 month')::date) = 'argento',
                           '086: la linea conta al 21% solo nel suo mese (un altro mese: nessuna linea al 21%, Argento)');
    -- lo storico del gruppo (riepilogo_mese) usa la stessa regola
    delete from public.numeri_mese where mese = m86 and partner_id = b;
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, percentuale, linee, dati_al)
      values (b, m86, 100, 12000, 21, '[{"codice":"3000002","vpg":9000}]', now());
    perform growup_test.come(u5);  -- A, sponsor di B
    perform growup_test.ok((select qualifica is null and percentuale = 21 from public.riepilogo_mese(m86) where partner_id = b),
                           '086: nello storico del gruppo B al 21% con una linea al 21% e 3.000 VP rimanenti: solo 21%');
    perform growup_test.deve_fallire(format('select public.qualifica_mappa(%L, 21, 0, 0, %L, %L)', b, '[{"codice":"3000002","vpg":0}]', m86),
                                     '086: dall''app nessuno chiama qualifica_mappa (non dice la percentuale di altre linee)');
    perform growup_test.come(null);
    perform growup_test.deve_fallire(format('select public.qualifica_mappa(%L, 21, 0, 0, %L, %L)', b, '[]', m86), '086: anon non la chiama');
    execute 'reset role';
    update public.numeri_mese set linee = '[{"codice":"3000002","vpg":7000}]' where partner_id = b and mese = m86;
    perform growup_test.come(u5);
    perform growup_test.ok((select qualifica = 'argento' from public.riepilogo_mese(m86) where partner_id = b),
                           '086: con 5.000 VP rimanenti nello storico del gruppo B è Argento');
    execute 'reset role';
    -- 087: una linea conta al 21% solo se sta sotto chi ha la mappa (R, sopra B, al 21% nel mese: non conta per B)
    delete from public.numeri_mese where mese = m86 and partner_id = r;
    insert into public.numeri_mese (partner_id, mese, vpg, percentuale, dati_al) values (r, m86, 9000, 21, now());
    perform growup_test.ok(public.qualifica_mappa(b, 21, 100, 12000, '[{"codice":"1000000","vpg":9000}]', m86) = 'argento',
                           '087: un codice che non sta sotto B non conta come linea al 21% (niente indizi sulla percentuale di altri)');
    perform growup_test.ok(public.qualifica_mappa(a, 21, 100, 12000, '[{"codice":"3000002","vpg":9000}]', m86) is null,
                           '087: la stessa linea conta per chi le sta sopra (A, sopra B e Fabio)');
    delete from public.numeri_mese where mese = m86 and partner_id = b;
    insert into public.numeri_mese (partner_id, mese, vpp, vpg, percentuale, linee, dati_al)
      values (b, m86, 100, 12000, 21, '[{"codice":"1000000","vpg":9000}]', now());
    perform growup_test.come(u5);
    perform growup_test.ok((select argento from public.mesi_qualifica(b) where mese = m86),
                           '087: anche nei mesi da Argento (038) un codice che non sta sotto B non conta');
    execute 'reset role';
    delete from public.numeri_mese where mese = m86 and partner_id in (b, x86, r);
  end;

  -- ---- 088: Experience, l'interruttore (spento per tutti; si accende solo sul database) ----
  execute 'reset role';
  perform growup_test.ok(not exists (select 1 from public.experience_impostazioni)
                         and (select valore = 'false'::jsonb from public.settings where chiave = 'experience_per_tutti'),
                         '088: dopo l''installazione Experience è spenta per tutti');
  perform growup_test.come(u5);  -- A
  perform growup_test.ok(not public.experience_attiva(), '088: A non è abilitato');
  perform growup_test.deve_fallire('select * from public.experience_impostazioni', '088: dal telefono non si legge chi è abilitato');
  perform growup_test.deve_fallire(format('insert into public.experience_impostazioni (partner_id, attiva) values (%L, true)', a), '088: A non si abilita da solo');
  perform growup_test.deve_fallire(format('select public.experience_abilitato(%L)', a), '088: dal telefono non si chiede se un profilo è abilitato');
  -- chi non è admin non accende l'interruttore generale (RLS di settings: nessuna riga cambiata)
  update public.settings set valore = 'true'::jsonb where chiave = 'experience_per_tutti';
  perform growup_test.ok(not public.experience_attiva(), '088: A non accende l''interruttore generale');
  perform growup_test.come(null);
  perform growup_test.deve_fallire('select public.experience_attiva()', '088: anon non chiama experience_attiva');
  perform growup_test.deve_fallire('select * from public.experience_impostazioni', '088: anon non legge la tabella');
  execute 'reset role';
  insert into public.experience_impostazioni (partner_id, attiva) values (a, true);
  perform growup_test.ok(public.experience_abilitato(a) and not public.experience_abilitato(b) and not public.experience_abilitato(null),
                         '088: acceso solo per A, solo A è abilitato');
  perform growup_test.come(u5);
  perform growup_test.ok(public.experience_attiva(), '088: A vede che è abilitato');
  perform growup_test.deve_fallire(format('update public.experience_impostazioni set attiva = false where partner_id = %L', a), '088: nemmeno chi è abilitato scrive la tabella');
  execute 'reset role';
  update public.partners set bloccato_il = now() where id = a;
  perform growup_test.ok(not public.experience_abilitato(a), '088: un profilo bloccato non è abilitato');
  update public.partners set bloccato_il = null where id = a;
  update public.experience_impostazioni set attiva = false where partner_id = a;
  perform growup_test.ok(not public.experience_abilitato(a), '088: spento, A non è più abilitato');
  update public.settings set valore = 'true'::jsonb where chiave = 'experience_per_tutti';
  perform growup_test.ok(public.experience_abilitato(a) and public.experience_abilitato(b), '088: con l''interruttore generale vale per tutti');
  update public.settings set valore = 'false'::jsonb where chiave = 'experience_per_tutti';
  delete from public.experience_impostazioni where partner_id = a;

  -- ---- 089: Experience, gli inviti ----
  declare
    i1 uuid; i2 uuid; pe uuid; altra uuid; k text; n0 int; oggi_it date := (now() at time zone 'Europe/Rome')::date;
  begin
    execute 'reset role';
    insert into public.experience_persone (proprietario, nome) values (b, 'Persona Di B') returning id into altra;
    select count(*) into n0 from public.activities where partner_id = a and tipo = 'contatto' and data = oggi_it;
    perform growup_test.come(u5);  -- A, spento
    perform growup_test.deve_fallire('select public.experience_crea(null, ''Massimo Prova'', ''Anna'')', '089: chi non è abilitato non crea inviti, nemmeno a mano');
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.experience_persone where nome = 'Massimo Prova'), '089: e la persona non entra nella Lista');
    insert into public.experience_impostazioni (partner_id, attiva) values (a, true);
    perform growup_test.come(null);
    perform growup_test.deve_fallire('select public.experience_crea(null, ''X'', ''Y'')', '089: anon non crea inviti');
    perform growup_test.deve_fallire('select * from public.experience_inviti', '089: anon non legge gli inviti');
    perform growup_test.come(u5);
    i1 := public.experience_crea(null, '  Massimo   Prova ', ' Anna ');
    select persona_id, codice into pe, k from public.experience_inviti where id = i1;
    perform growup_test.ok((select saluto = 'Massimo' and firma = 'Anna' and inviato_il is null from public.experience_inviti where id = i1) and k ~ '^[0-9a-f]{32}$',
                           '089: saluto con la prima parola, firma, codice da 32 caratteri, da inviare');
    perform growup_test.ok((select nome = 'Massimo   Prova' from public.experience_persone where id = pe) and not exists (select 1 from public.persone where id = pe or nome ilike 'Massimo%Prova'), '089: la persona sta in Experience, non nella Lista (094)');
    perform growup_test.ok(public.experience_crea(pe, null, 'Altro') = i1 and (select firma from public.experience_inviti where id = i1) = 'Anna',
                           '089: per la stessa persona si riapre lo stesso invito');
    perform growup_test.deve_fallire(format('select public.experience_crea(%L, null, ''Anna'')', altra), '089: A non invita una persona della Lista di B');
    perform growup_test.deve_fallire('select public.experience_crea(null, ''   '', ''Anna'')', '089: serve il nome');
    perform growup_test.deve_fallire('select public.experience_crea(null, ''Nome'', '' '')', '089: serve la firma');
    perform growup_test.deve_fallire(format('insert into public.experience_inviti (persona_id, codice, saluto, firma) values (%L, %L, ''x'', ''y'')', pe, repeat('a', 32)), '089: niente inserimenti diretti');
    perform growup_test.deve_fallire(format('update public.experience_inviti set codice = %L where id = %L', repeat('a', 32), i1), '089: il codice non si cambia');
    perform growup_test.deve_fallire(format('update public.experience_inviti set inviato_il = null where id = %L', i1), '089: la data di invio non si cambia');
    perform growup_test.deve_fallire('select proprietario from public.experience_inviti', '089: si leggono solo le colonne previste');
    update public.experience_inviti set saluto = 'Max' where id = i1;
    perform growup_test.ok((select saluto from public.experience_inviti where id = i1) = 'Max', '089: il saluto si cambia');
    perform growup_test.deve_fallire(format('update public.experience_inviti set saluto = '' '' where id = %L', i1), '089: il saluto non può essere vuoto');
    -- l'invio segna la data una volta sola e nient'altro (094: niente passi né contatti della settimana)
    perform public.experience_inviato(i1);
    execute 'reset role'; update public.experience_inviti set inviato_il = now() - interval '1 day' where id = i1;
    perform growup_test.come(u5); perform public.experience_inviato(i1);
    perform growup_test.ok((select inviato_il < now() - interval '23 hours' from public.experience_inviti where id = i1), '089: inviato due volte, resta la prima data');
    execute 'reset role';
    perform growup_test.ok((select count(*) from public.activities where partner_id = a and tipo = 'contatto' and data = oggi_it) = n0
                           and not exists (select 1 from public.passi where persona_id = pe), '094: mandare l''invito non segna passi né contatti');
    -- gli altri: né sponsor (R, admin) né downline (B)
    execute 'reset role'; insert into public.experience_impostazioni (partner_id, attiva) values (r, true), (b, true) on conflict (partner_id) do update set attiva = true;
    perform growup_test.come(u6);  -- R, admin e upline di A
    perform growup_test.ok(growup_test.righe('select id from public.experience_inviti') = 0, '089: l''admin e upline non vede gli inviti di A');
    perform growup_test.deve_fallire(format('select public.experience_inviato(%L)', i1), '089: e non li segna');
    update public.experience_inviti set saluto = 'Rubato' where id = i1;
    perform growup_test.ok(position(k in public.copia_dati()::text) = 0 and position('experience_inviti' in public.copia_dati()::text) = 0, '089: gli inviti non vanno nella copia dei dati');
    execute 'reset role';
    perform growup_test.ok((select saluto from public.experience_inviti where id = i1) = 'Max', '089: né cambia il saluto');
    -- interruttore spento: più niente
    update public.experience_impostazioni set attiva = false where partner_id = a;
    perform growup_test.come(u5);
    perform growup_test.deve_fallire(format('select public.experience_inviato(%L)', i1), '089: spento l''interruttore non si segna più');
    update public.experience_inviti set saluto = 'Spento' where id = i1;
    perform growup_test.ok((select saluto from public.experience_inviti where id = i1) = 'Max', '089: e il saluto non si cambia');
    execute 'reset role'; update public.experience_impostazioni set attiva = true where partner_id = a;
    -- il limite di 30 al giorno
    perform growup_test.come(u5);
    for j in 1..29 loop perform public.experience_crea(null, 'Limite ' || j, 'Anna'); end loop;
    perform growup_test.deve_fallire('select public.experience_crea(null, ''Limite 30'', ''Anna'')', '089: al massimo 30 inviti al giorno');
    perform growup_test.ok(not exists (select 1 from public.experience_persone where nome = 'Limite 30'), '089: oltre il limite la persona non si crea');
    perform growup_test.ok(public.experience_crea(pe, null, 'Anna') = i1, '089: oltre il limite un invito che c''è già si riapre');
    -- tolta la persona, via l'invito
    delete from public.experience_persone where id = pe;
    perform growup_test.ok(not exists (select 1 from public.experience_inviti where id = i1), '089: tolta la persona, l''invito si cancella');
    execute 'reset role';
    delete from public.experience_persone where proprietario = a and nome like 'Limite %'; delete from public.experience_persone where id = altra;
    perform growup_test.ok(not exists (select 1 from public.experience_inviti), '089: nessun invito senza persona');
    delete from public.experience_impostazioni;
  end;

  -- ---- 090: Experience, il primo telefono e le risposte ----
  declare
    i1 uuid; pe uuid; k text; t1 text := repeat('1a', 16); t2 text := repeat('2b', 16); x jsonb; j jsonb;
    buone jsonb := '[[1],[0,5],[0,1,2,3],[2],[3],[0]]';
    niente constant jsonb := '{"stato":"sconosciuto"}';
  begin
    execute 'reset role';
    insert into public.experience_impostazioni (partner_id, attiva) values (a, true);
    perform growup_test.come(u5);
    i1 := public.experience_crea(null, 'Massimo Prova', 'Anna');
    select persona_id, codice into pe, k from public.experience_inviti where id = i1;
    perform growup_test.deve_fallire(format('select public.experience_apri(%L, %L)', k, t1), '090: chi è entrato nell''app non usa le funzioni della landing');
    perform growup_test.deve_fallire('select telefono_hash from public.experience_inviti', '090: l''impronta del telefono non si legge');
    perform growup_test.come(null);
    -- codici sbagliati: sempre la stessa risposta
    perform growup_test.ok(public.experience_apri(repeat('f', 32), t1) = niente and public.experience_apri('x', t1) = niente and public.experience_apri(null, null) = niente
                           and public.experience_apri(k, 'corto') = niente and public.experience_apri(k || ''' or 1=1', t1) = niente, '090: codice o telefono non validi: «sconosciuto»');
    perform growup_test.ok(public.experience_rispondi(k, t1, buone, 1) = niente, '090: non si risponde senza avere aperto');
    -- il primo telefono, poi un altro
    x := public.experience_apri(k, t1);
    perform growup_test.ok(x = '{"stato":"primo","saluto":"Massimo","firma":"Anna"}', '090: il primo telefono riceve saluto e firma');
    perform growup_test.ok(public.experience_apri(k, t1) = x, '090: riaprendo dallo stesso telefono, lo stesso');
    x := public.experience_apri(k, t2);
    perform growup_test.ok(x = '{"stato":"altro","firma":"Anna","entrato":false}' and x::text !~* 'massimo', '090: un altro telefono non riceve il nome');
    perform growup_test.ok(public.experience_rispondi(k, t2, buone, 1) = niente, '090: un altro telefono non risponde al suo posto');
    -- le risposte non possibili
    for j in select v::jsonb from unnest(array['[]', 'null', '{}', '[[1],[0,5],[0],[2],[3]]', '[[1],[0,5],[0],[2],[3],[]]', '[[4],[0],[0],[0],[0],[0]]', '[[0,1],[0],[0],[0],[0],[0]]',
      '[[0],[0,1,2],[0],[0],[0],[0]]', '[[0],[1,1],[0],[0],[0],[0]]', '[[0],[6],[0],[0],[0],[0]]', '[[-1],[0],[0],[0],[0],[0]]', '[[0.5],[0],[0],[0],[0],[0]]', '[["0"],[0],[0],[0],[0],[0]]',
      '[["<b>"],[0],[0],[0],[0],[0]]', '[0,0,0,0,0,0]', '[[0],[0],[0,1,2,3,3],[0],[0],[0]]']) v loop
      perform growup_test.ok(public.experience_rispondi(k, t1, j, 1) = '{"stato":"non_valido"}', '090: risposte non possibili rifiutate: ' || j::text);
    end loop;
    perform growup_test.ok(public.experience_rispondi(k, t1, null, 1) = '{"stato":"non_valido"}' and public.experience_rispondi(k, t1, buone, 3) = '{"stato":"non_valido"}'
                           and public.experience_rispondi(k, t1, buone, null) = '{"stato":"non_valido"}', '090: senza risposte o con un''altra versione no');
    -- quelle buone, fino a 5 volte
    perform growup_test.ok(public.experience_rispondi(k, t1, buone, 1) = '{"stato":"ok"}', '090: le risposte si salvano e non tornano indietro');
    for n in 2..5 loop perform public.experience_rispondi(k, t1, '[[0],[1],[2],[3],[0],[1]]', 1); end loop;
    perform growup_test.ok(public.experience_rispondi(k, t1, buone, 1) = '{"stato":"limite"}', '090: al massimo 5 invii per telefono');
    -- anon non tocca le tabelle né le altre funzioni
    perform growup_test.deve_fallire('select * from public.experience_risposte', '090: anon non legge le risposte');
    perform growup_test.deve_fallire('select codice from public.experience_inviti', '090: anon non legge i codici');
    perform growup_test.deve_fallire('insert into public.experience_risposte (telefono_hash) values (''x'')', '090: anon non scrive nelle tabelle');
    perform growup_test.deve_fallire(format('select public.experience_riapri(%L)', i1), '090: anon non riapre un invito');
    perform growup_test.deve_fallire('select public.experience_risposte_valide(''[]'', 1)', '090: anon non chiama il controllo interno');
    execute 'reset role';
    perform growup_test.ok((select count(*) = 1 and bool_and(risposte = '[[0],[1],[2],[3],[0],[1]]' and persona_id = pe and proprietario = a and invii = 5 and telefono_hash <> t1)
                              from public.experience_risposte where invito_id = i1), '090: una riga sola, con le ultime risposte e solo l''impronta del telefono');
    perform growup_test.ok(not exists (select 1 from public.passi where persona_id = pe), '090: aprire e rispondere non segna passi');
    -- chi vede cosa
    perform growup_test.come(u5);
    perform growup_test.ok((select count(finito_il) from public.experience_risposte where invito_id = i1) = 1 and (select aperto_il is not null from public.experience_inviti where id = i1), '090: A vede che ha aperto e finito');
    perform growup_test.ok((select risposte is not null from public.experience_risposte where invito_id = i1), '090: A legge le risposte (dalla 093)');
    perform growup_test.deve_fallire('delete from public.experience_risposte', '090: né si cancellano da sole');
    perform growup_test.deve_fallire(format('select public.experience_riapri(%L)', i1), '090: «L''ho aperto io» non vale se ha già risposto');
    execute 'reset role'; insert into public.experience_impostazioni (partner_id, attiva) values (r, true);
    perform growup_test.come(u6);
    perform growup_test.ok(growup_test.righe('select id from public.experience_risposte') = 0, '090: l''admin e upline non vede le risposte di A');
    perform growup_test.deve_fallire(format('select public.experience_riapri(%L)', i1), '090: né riapre il suo invito');
    perform growup_test.ok(position('experience_risposte' in public.copia_dati()::text) = 0 and position('telefono_hash' in public.copia_dati()::text) = 0, '090: le risposte non vanno nella copia dei dati');
    -- «L'ho aperto io»
    execute 'reset role'; delete from public.experience_risposte where invito_id = i1;
    perform growup_test.come(u5); perform public.experience_riapri(i1);
    perform growup_test.ok((select aperto_il is null from public.experience_inviti where id = i1), '090: «L''ho aperto io»: torna da aprire');
    perform growup_test.come(null);
    x := public.experience_apri(k, t2);
    perform growup_test.ok(x->>'stato' = 'primo' and public.experience_apri(k, t1)->>'stato' = 'altro', '090: e il primo che apre adesso prende il posto');
    -- interruttore spento o Partner bloccato: il link non si apre
    execute 'reset role'; update public.experience_impostazioni set attiva = false where partner_id = a;
    perform growup_test.come(null);
    perform growup_test.ok(public.experience_apri(k, t2) = niente and public.experience_rispondi(k, t2, buone, 1) = niente, '090: interruttore spento, il link è chiuso');
    execute 'reset role'; update public.experience_impostazioni set attiva = true where partner_id = a; update public.partners set bloccato_il = now() where id = a;
    perform growup_test.come(null);
    perform growup_test.ok(public.experience_apri(k, t2) = niente and public.experience_rispondi(k, t2, buone, 1) = niente, '090: Partner bloccato, il link è chiuso');
    execute 'reset role'; update public.partners set bloccato_il = null where id = a;
    perform growup_test.come(null); perform public.experience_rispondi(k, t2, buone, 1);
    -- i 24 mesi: le risposte contano; tolto solo l'invito restano; tolta la persona spariscono
    execute 'reset role';
    alter table public.experience_persone disable trigger user;
    update public.experience_persone set creato_il = now() - interval '30 months', aggiornato_il = now() - interval '30 months' where id = pe;
    alter table public.experience_persone enable trigger user;
    update public.experience_risposte set creato_il = now() - interval '30 months', finito_il = now() - interval '2 months' where persona_id = pe;
    update public.experience_inviti set creato_il = now() - interval '30 months', aperto_il = now() - interval '30 months', inviato_il = null where persona_id = pe;
    perform public.pulisci_contatti_scaduti();
    perform growup_test.ok(exists (select 1 from public.experience_persone where id = pe), '090: chi ha risposto 2 mesi fa non si cancella');
    delete from public.experience_inviti where id = i1;
    perform growup_test.ok((select count(*) from public.experience_risposte where persona_id = pe and invito_id is null) = 1, '090: tolto solo l''invito, le risposte restano alla persona');
    update public.experience_risposte set finito_il = now() - interval '25 months' where persona_id = pe;
    perform public.pulisci_contatti_scaduti();
    perform growup_test.ok(not exists (select 1 from public.experience_persone where id = pe) and not exists (select 1 from public.experience_risposte), '090: dopo 24 mesi spariscono la persona e le sue risposte');
    delete from public.experience_impostazioni;
  end;

  -- ---- 091: Experience, il link girato ----
  declare
    i1 uuid; pe uuid; da uuid; la uuid; k text; t1 text := repeat('1a', 16); x jsonb; x_id uuid; fp text; n0 int;
    r1 constant jsonb := '[[0],[0],[0],[0],[0],[0]]'; niente constant jsonb := '{"stato":"sconosciuto"}'; ok constant jsonb := '{"stato":"ok"}'; no constant jsonb := '{"stato":"non_valido"}';
  begin
    execute 'reset role';
    -- le cifre: gli stessi casi e risultati di cifreTelefono in app.js (sezione 174 dei test)
    perform growup_test.ok((select bool_and(public.experience_cifre(a1) = b1) from (values ('333 123 4567', '3331234567'), ('+39 333-1234567', '3331234567'), ('0039 (333) 123.45.67', '3331234567'),
      ('+41 79 123 45 67', '0041791234567'), ('0041791234567', '0041791234567'), ('12345', ''), ('', ''), ('ciao', ''), ('02 1234567', '021234567'), ('39 333 1234567', '393331234567')) q(a1, b1))
      and public.experience_cifre(null) = '', '091: le cifre di un numero come nell''app');
    insert into public.experience_impostazioni (partner_id, attiva) values (a, true);
    perform growup_test.come(u5);
    execute 'reset role'; insert into public.experience_persone (proprietario, nome, contatto, social, note) values (a, 'Davide Prova', '333 000 0910', '@davide', 'nota mia') returning id into da;
    -- nella Lista di A c'è già il numero di Laura: Experience non lo guarda e non lo tocca (094)
    insert into public.persone (proprietario, nome, contatto) values (a, 'In Lista 94', '3330000912'); perform growup_test.come(u5);
    i1 := public.experience_crea(null, 'Massimo Prova', 'Anna'); select persona_id, codice into pe, k from public.experience_inviti where id = i1;
    execute 'reset role'; insert into public.experience_persone (proprietario, nome, contatto) values (b, 'Di B', '3330000911');
    select count(*) into n0 from public.activities;
    perform growup_test.come(null);
    fp := repeat('2b', 16);
    perform growup_test.ok(public.experience_entra(k, fp, 'Laura', null, '@laura', true, 1) = niente, '091: prima che qualcuno apra non si entra');
    perform public.experience_apri(k, t1);
    perform growup_test.ok(public.experience_entra(k, t1, 'Laura', null, '@laura', true, 1) = niente, '091: il primo telefono non passa da qui');
    perform growup_test.ok(public.experience_apri(k, fp) = '{"stato":"altro","firma":"Anna","entrato":false}', '091: un altro telefono, non ancora entrato');
    perform growup_test.ok(public.experience_rispondi(k, fp, r1, 1) = niente, '091: senza lasciare i contatti non si risponde');
    -- quello che manca o non va
    perform growup_test.ok(public.experience_entra(k, fp, '  ', '3330000912', null, true, 1) = no and public.experience_entra(k, fp, 'Laura', '', ' ', true, 1) = no
      and public.experience_entra(k, fp, 'Laura', '3330000912', null, false, 1) = no and public.experience_entra(k, fp, 'Laura', '3330000912', null, null, 1) = no
      and public.experience_entra(k, fp, 'Laura', '3330000912', null, true, 2) = no and public.experience_entra(k, fp, 'Laura', '12ab', null, true, 1) = no
      and public.experience_entra(k, fp, 'Laura', '123', '@laura', true, 1) = no and public.experience_entra(k, fp, repeat('x', 81), '3330000912', null, true, 1) = no
      and public.experience_entra(k, fp, 'Laura', null, repeat('x', 81), true, 1) = no and public.experience_entra(k, fp, E'\u200B', '3330000912', null, true, 1) = no,
      '091: servono nome, un contatto valido e il consenso, nelle misure giuste');
    execute 'reset role'; perform growup_test.ok(not exists (select 1 from public.experience_risposte where invito_id = i1), '091: niente di tutto questo si salva'); perform growup_test.come(null);
    -- Laura entra: persona nuova
    perform growup_test.ok(public.experience_entra(k, fp, E'  Laura \n <b>Bianchi</b>\u202E ', '+39 333 000 0912', '@laura', true, 1) = ok, '091: Laura entra');
    perform growup_test.ok(public.experience_entra(k, fp, 'Altro Nome', '3339999999', null, true, 1) = ok, '091: la stessa richiesta due volte risponde uguale');
    perform growup_test.ok(public.experience_apri(k, fp) = '{"stato":"altro","firma":"Anna","entrato":true}', '091: riaprendo è già entrata, senza dati salvati');
    execute 'reset role';
    select persona_id into la from public.experience_risposte where invito_id = i1 and girato;
    perform growup_test.ok((select nome = 'Laura <b>Bianchi</b>' and contatto = '+39 333 000 0912' and social = '@laura' and proprietario = a from public.experience_persone where id = la)
      and (select count(*) from public.experience_persone where proprietario = a and nome ilike '%laura%') = 1 and not exists (select 1 from public.experience_persone where nome = 'Altro Nome')
      and not exists (select 1 from public.persone where nome ilike '%laura%') and (select count(*) from public.persone where nome = 'In Lista 94' and contatto = '3330000912') = 1, '091: una persona sola, in Experience, con il testo ripulito dagli invisibili');
    perform growup_test.ok((select girato and not gia_in_lista and consenso_il is not null and consenso_versione = 1 and visto_il is null and finito_il is null from public.experience_risposte where persona_id = la),
      '091: con data e versione del consenso');
    perform growup_test.ok((select count(*) from public.activities) = n0 and not exists (select 1 from public.passi where persona_id = la), '091: non segna nessun contatto');
    -- il numero di Davide, scritto da un altro: la stessa risposta, la scheda non cambia
    perform growup_test.come(null);
    x := public.experience_entra(k, repeat('3c', 16), 'Finto Davide', '0039 333.000.0910', '@finto', true, 1);
    perform growup_test.ok(x = ok, '091: con un numero già in Lista la risposta è identica');
    -- il numero di una persona di B non si riconosce (altra Lista)
    perform growup_test.ok(public.experience_entra(k, repeat('4d', 16), 'Di Fuori', '3330000911', null, true, 1) = ok, '091: un numero della Lista di un altro Partner non si riconosce');
    execute 'reset role';
    perform growup_test.ok((select nome = 'Davide Prova' and contatto = '333 000 0910' and social = '@davide' and note = 'nota mia' from public.experience_persone where id = da), '091: la scheda di Davide non cambia');
    perform growup_test.ok((select gia_in_lista and nome_scritto = 'Finto Davide' and social_scritto = '@finto' from public.experience_risposte where persona_id = da), '091: quello che ha scritto resta da mostrare ad A');
    perform growup_test.ok((select count(*) from public.experience_persone where proprietario = b and nome = 'Di Fuori') = 0 and (select count(*) from public.experience_persone where proprietario = a and nome = 'Di Fuori') = 1, '091: e B non se ne accorge');
    -- Laura risponde
    perform growup_test.come(null);
    perform growup_test.ok(public.experience_rispondi(k, fp, r1, 1) = ok, '091: Laura risponde alle domande');
    for n in 2..5 loop perform public.experience_rispondi(k, fp, r1, 1); end loop;
    perform growup_test.ok(public.experience_rispondi(k, fp, r1, 1) = '{"stato":"limite"}', '091: anche per lei al massimo 5 invii');
    -- il limite: 5 l'ora per link (ne sono entrati 3)
    perform public.experience_entra(k, repeat('5e', 16), 'Q', null, '@q', true, 1); perform public.experience_entra(k, repeat('6f', 16), 'R', null, '@r', true, 1);
    perform growup_test.ok(public.experience_entra(k, repeat('70', 16), 'S', null, '@s', true, 1) = '{"stato":"limite"}', '091: al massimo 5 persone l''ora per link');
    execute 'reset role'; update public.experience_risposte set creato_il = now() - interval '2 hours' where girato;
    for n in 1..15 loop
      insert into public.experience_persone (proprietario, nome) values (a, 'Tanti ' || n) returning id into x_id;
      insert into public.experience_risposte (proprietario, persona_id, invito_id, telefono_hash, girato, nome_scritto, consenso_il, consenso_versione, creato_il) values (a, x_id, i1, 'h' || n, true, 'T', now(), 1, now() - interval '3 days');
    end loop;
    perform growup_test.come(null); perform growup_test.ok(public.experience_entra(k, repeat('70', 16), 'S', null, '@s', true, 1) = '{"stato":"limite"}', '091: al massimo 20 persone per link');
    execute 'reset role'; delete from public.experience_persone where nome like 'Tanti %';
    for n in 1..25 loop
      insert into public.experience_persone (proprietario, nome) values (a, 'Tanti ' || n) returning id into x_id;
      insert into public.experience_risposte (proprietario, persona_id, invito_id, telefono_hash, girato, nome_scritto, consenso_il, consenso_versione, creato_il) values (a, x_id, null, 'g' || n, true, 'T', now(), 1, now() - interval '2 hours');
    end loop;
    perform growup_test.come(null); perform growup_test.ok(public.experience_entra(k, repeat('70', 16), 'S', null, '@s', true, 1) = '{"stato":"limite"}', '091: al massimo 30 persone al giorno per Partner');
    execute 'reset role'; delete from public.experience_persone where nome like 'Tanti %';
    -- chi vede, «Fatto», «L'ho aperto io»
    insert into public.experience_impostazioni (partner_id, attiva) values (r, true);
    perform growup_test.come(u6);
    perform growup_test.ok(growup_test.righe('select id from public.experience_risposte') = 0 and not exists (select 1 from public.experience_persone where id = la), '091: l''admin e upline non vede né le righe né Laura');
    perform growup_test.ok(public.copia_dati()::text !~ 'Laura|@laura|333 000 0912', '091: Laura non va nella copia dei dati');
    execute 'reset role'; select id into x_id from public.experience_risposte where persona_id = la;
    perform growup_test.come(u6); perform growup_test.deve_fallire(format('select public.experience_visto(%L)', x_id), '091: né segna «Fatto»');
    perform growup_test.come(u5); perform public.experience_visto(x_id);
    perform growup_test.ok((select visto_il is not null and nome_scritto is not null from public.experience_risposte where id = x_id), '091: A segna «Fatto»');
    perform growup_test.deve_fallire(format('update public.experience_risposte set nome_scritto = ''x'' where id = %L', x_id), '091: quello che è stato scritto non si cambia');
    perform growup_test.deve_fallire('select telefono_hash from public.experience_risposte', '091: l''impronta del telefono non si legge');
    perform public.experience_riapri(i1);
    perform growup_test.come(null);
    perform growup_test.ok(public.experience_apri(k, fp)->>'stato' = 'altro', '091: dopo «L''ho aperto io» Laura non diventa il primo telefono');
    perform growup_test.ok(public.experience_apri(k, t1)->>'stato' = 'primo', '091: e il posto è di chi apre adesso');
    perform growup_test.deve_fallire(format('select public.experience_visto(%L)', x_id), '091: anon non segna «Fatto»');
    perform growup_test.deve_fallire('select public.experience_cifre(''333'')', '091: anon non chiama le funzioni interne');
    -- interruttore spento; tolto Massimo, Laura resta con le sue risposte; tolta Laura spariscono
    execute 'reset role'; update public.experience_impostazioni set attiva = false where partner_id = a;
    perform growup_test.come(null); perform growup_test.ok(public.experience_entra(k, repeat('70', 16), 'S', null, '@s', true, 1) = niente, '091: interruttore spento, non si entra');
    execute 'reset role'; update public.experience_impostazioni set attiva = true where partner_id = a;
    perform growup_test.come(u5); delete from public.experience_persone where id = pe;
    perform growup_test.ok((select invito_id is null and finito_il is not null and consenso_il is not null from public.experience_risposte where id = x_id), '091: tolto Massimo, Laura resta con il suo consenso');
    delete from public.experience_persone where id = la;
    perform growup_test.ok(not exists (select 1 from public.experience_risposte where id = x_id), '091: tolta Laura spariscono le sue risposte');
    execute 'reset role'; delete from public.experience_persone where proprietario in (a, b) and nome in ('Davide Prova', 'Di Fuori', 'Di B', 'Q', 'R'); delete from public.persone where nome = 'In Lista 94';
    delete from public.experience_impostazioni;
  end;

  -- ---- 092: Experience, la notifica «persona nuova» ----
  declare
    i1 uuid; k text; ch text; n int; ok constant jsonb := '{"stato":"ok"}'; r1 constant jsonb := '[[0],[0],[0],[0],[0],[0]]';
  begin
    execute 'reset role';
    insert into public.experience_impostazioni (partner_id, attiva) values (a, true);
    delete from public.notifiche_eventi where partner_id = a;
    insert into public.notifiche_telefoni (partner_id, endpoint, p256dh, auth) values (a, 'https://fcm.googleapis.com/fcm/send/prova-a92', 'k', 'a');
    perform growup_test.come(u5);
    i1 := public.experience_crea(null, 'Massimo Prova', 'Anna'); select codice into k from public.experience_inviti where id = i1;
    perform growup_test.come(null);
    perform public.experience_apri(k, repeat('1a', 16)); perform public.experience_rispondi(k, repeat('1a', 16), r1, 1);
    execute 'reset role';
    perform growup_test.ok(not exists (select 1 from public.notifiche_eventi where partner_id = a), '092: aprire e finire le domande non manda notifiche');
    perform growup_test.come(null);
    perform growup_test.ok(public.experience_entra(k, repeat('2b', 16), 'Laura Segreta', '3330000920', '@laura', true, 1) = ok, '092: Laura entra');
    execute 'reset role';
    select chiave into ch from public.notifiche_eventi where partner_id = a;
    perform growup_test.ok((select count(*) = 1 and bool_and(titolo = 'Growup · Experience' and corpo = 'Una persona nuova è arrivata da un tuo invito.' and url = './?apri=experience')
                              from public.notifiche_eventi where partner_id = a), '092: un avviso, con titolo e indirizzo di Experience');
    perform growup_test.ok((select count(*) = 1 and bool_and(q.titolo = 'Growup · Experience' and q.url = './?apri=experience' and row_to_json(q)::text !~* 'laura|massimo|anna|0920')
                              from public.notifiche_da_inviare(now()) q where q.chiave = 'evento-' || ch), '092: parte al prossimo giro, solo al telefono di A e senza nomi');
    -- altre persone prima del giro: resta uno; dopo l'invio ne nasce un altro
    perform growup_test.come(null); perform public.experience_entra(k, repeat('3c', 16), 'Due', null, '@due', true, 1); perform public.experience_rispondi(k, repeat('3c', 16), r1, 1);
    execute 'reset role'; perform growup_test.ok((select count(*) from public.notifiche_eventi where partner_id = a) = 1, '092: due persone prima del giro, una notifica sola');
    perform public.notifiche_segna(a, 'evento-' || ch);
    perform growup_test.ok(not exists (select 1 from public.notifiche_da_inviare(now()) q where q.chiave = 'evento-' || ch), '092: inviata una volta sola');
    perform growup_test.come(null); perform public.experience_entra(k, repeat('4d', 16), 'Tre', null, '@tre', true, 1);
    execute 'reset role'; perform growup_test.ok((select count(*) from public.notifiche_eventi where partner_id = a) = 2, '092: chi arriva dopo l''invio fa partire una notifica nuova');
    -- se l'avviso non si può scrivere, chi lascia i contatti entra lo stesso
    update public.notifiche_eventi set creato_il = now() - interval '1 hour' where partner_id = a;
    alter table public.notifiche_eventi add constraint prova92 check (chiave not like 'experience-%') not valid;
    perform growup_test.come(null); perform growup_test.ok(public.experience_entra(k, repeat('5e', 16), 'Quattro', null, '@quattro', true, 1) = ok, '092: un errore nell''avviso non ferma chi entra');
    execute 'reset role'; alter table public.notifiche_eventi drop constraint prova92;
    perform growup_test.ok((select count(*) from public.notifiche_eventi where partner_id = a) = 2, '092: (in quel caso l''avviso non c''è)');
    perform growup_test.come(u5); perform growup_test.deve_fallire('select public.experience_avvisa()', '092: dal telefono non si chiama');
    execute 'reset role'; delete from public.experience_persone where proprietario = a and nome in ('Massimo Prova', 'Laura Segreta', 'Due', 'Tre', 'Quattro');
    delete from public.notifiche_telefoni where endpoint like '%prova-a92'; delete from public.experience_impostazioni;
  end;

  -- ---- 093: Experience, la scheda della persona ----
  declare
    i1 uuid; k text; la uuid; lb uuid; al uuid; r1 constant jsonb := '[[0],[1],[2],[3],[0],[1]]';
  begin
    execute 'reset role';
    insert into public.experience_impostazioni (partner_id, attiva) values (a, true), (b, true);
    insert into public.experience_persone (proprietario, nome) values (b, 'Di B 93') returning id into al;
    perform growup_test.come(u5);
    i1 := public.experience_crea(null, 'Massimo Prova', 'Anna'); select codice into k from public.experience_inviti where id = i1;
    execute 'reset role'; insert into public.experience_persone (proprietario, nome, note, social) values (a, 'Laura Bianchi', 'la mia nota', '@mia') returning id into lb;
    perform growup_test.come(null);
    perform public.experience_apri(k, repeat('1a', 16)); perform public.experience_entra(k, repeat('2b', 16), 'Laura', '3330000930', '@nuovo', true, 1); perform public.experience_rispondi(k, repeat('2b', 16), r1, 1);
    perform growup_test.come(u5);
    select persona_id into la from public.experience_risposte where girato;
    perform growup_test.ok((select risposte = r1 and versione = 1 and consenso_versione = 1 from public.experience_risposte where persona_id = la), '093: A legge le risposte');
    -- chi non può
    perform growup_test.deve_fallire(format('select public.experience_unisci(%L, %L)', la, al), '093: non si unisce a una persona di un altro');
    perform growup_test.deve_fallire(format('select public.experience_unisci(%L, %L)', al, lb), '093: né una persona di un altro alle mie');
    perform growup_test.deve_fallire(format('select public.experience_unisci(%L, %L)', la, la), '093: né una persona a sé stessa');
    perform growup_test.deve_fallire(format('select public.experience_unisci(%L, %L)', lb, la), '093: si unisce solo chi è arrivato dal link girato');
    execute 'reset role'; insert into public.experience_impostazioni (partner_id, attiva) values (r, true);
    perform growup_test.come(u6);
    perform growup_test.ok(growup_test.righe('select risposte from public.experience_risposte') = 0, '093: l''admin e upline non legge le risposte di A');
    perform growup_test.deve_fallire(format('select public.experience_unisci(%L, %L)', la, lb), '093: né unisce le sue persone');
    perform growup_test.ok(position('0930' in public.copia_dati()::text) = 0, '093: niente nella copia dei dati');
    perform growup_test.come(null); perform growup_test.deve_fallire(format('select public.experience_unisci(%L, %L)', la, lb), '093: anon non unisce');
    perform growup_test.come(u5); update public.experience_persone set note = 'nota nuova' where id = la;
    perform public.experience_unisci(la, lb);
    perform growup_test.ok(not exists (select 1 from public.experience_persone where id = la)
      and (select nome = 'Laura Bianchi' and contatto = '3330000930' and social = '@mia' and note = E'la mia nota\nnota nuova' from public.experience_persone where id = lb),
      '093: resta la scheda che c''era: il numero vuoto si riempie, il social non cambia, le note si sommano');
    perform growup_test.ok((select persona_id = lb and risposte = r1 and consenso_il is not null and social_scritto = '@nuovo' and visto_il is not null from public.experience_risposte where girato), '093: con le risposte, il consenso e quello che aveva scritto');
    perform growup_test.deve_fallire(format('select public.experience_unisci(%L, (select id from public.experience_persone where nome = ''Massimo Prova''))', lb), '093: la scheda che c''era prima non si può a sua volta unire (e perdere)');
    execute 'reset role'; update public.experience_impostazioni set attiva = false where partner_id = a;
    perform growup_test.come(u5); perform growup_test.deve_fallire(format('select public.experience_unisci(%L, %L)', lb, la), '093: a interruttore spento non si unisce');
    execute 'reset role'; delete from public.experience_persone where nome in ('Laura Bianchi', 'Massimo Prova', 'Di B 93') and proprietario in (a, b);
    delete from public.notifiche_eventi where chiave like 'experience-%'; delete from public.experience_impostazioni;
  end;

  -- ---- 094: Experience a sé: le persone di Experience ----
  declare
    pe uuid; li uuid; prima jsonb; vecchia uuid;
  begin
    execute 'reset role';
    insert into public.experience_impostazioni (partner_id, attiva) values (a, true), (r, true);
    insert into public.persone (proprietario, nome, contatto) values (a, 'Solo Lista 94', '3330000940') returning id into li;
    perform growup_test.come(u6); prima := public.numeri_persone(a);
    perform growup_test.come(u5);
    pe := public.experience_crea(null, 'Solo Experience', 'Anna'); select persona_id into pe from public.experience_inviti where id = pe;
    perform growup_test.deve_fallire(format('select public.experience_crea(%L, null, ''Anna'')', li), '094: una persona della Lista non si invita per id: Experience ha le sue');
    perform growup_test.deve_fallire('insert into public.experience_persone (nome) values (''A mano'')', '094: niente inserimenti diretti');
    perform growup_test.deve_fallire(format('update public.experience_persone set proprietario = %L where id = %L', b, pe), '094: il proprietario non si cambia');
    perform growup_test.deve_fallire(format('update public.experience_persone set nome = '' '' where id = %L', pe), '094: il nome non può essere vuoto');
    update public.experience_persone set nome = 'Solo Experience 2', contatto = '333', fonte = 'social', note = 'mia' where id = pe;
    perform growup_test.ok((select nome = 'Solo Experience 2' and fonte = 'social' and aggiornato_il >= creato_il from public.experience_persone where id = pe), '094: A cambia i dati della sua persona');
    -- l'upline: né la persona, né un numero in più
    perform growup_test.come(u6);
    perform growup_test.ok(growup_test.righe('select id from public.experience_persone') = 0 and public.numeri_persone(a) = prima, '094: l''upline e admin non la vede, nemmeno nei numeri');
    perform growup_test.ok(growup_test.righe(format('update public.experience_persone set nome = ''X'' where id = %L', pe)) = 0 and growup_test.righe(format('delete from public.experience_persone where id = %L', pe)) = 0, '094: né la cambia o la toglie');
    perform growup_test.ok(position('Solo Experience' in public.copia_dati()::text) = 0, '094: non va nella copia dei dati');
    perform growup_test.come(null); perform growup_test.deve_fallire('select * from public.experience_persone', '094: anon non legge le persone');
    -- a interruttore spento non si cambia, ma si può togliere
    execute 'reset role'; update public.experience_impostazioni set attiva = false where partner_id = a; perform growup_test.come(u5);
    perform growup_test.ok(growup_test.righe(format('update public.experience_persone set nome = ''X'' where id = %L', pe)) = 0, '094: a interruttore spento non si cambia');
    delete from public.experience_persone where id = pe;
    perform growup_test.ok(not exists (select 1 from public.experience_persone where id = pe) and not exists (select 1 from public.experience_inviti where persona_id = pe) and exists (select 1 from public.persone where id = li), '094: tolta da Experience, via l''invito; la Lista non cambia');
    -- 24 mesi: conta l'ultima cosa successa
    execute 'reset role';
    insert into public.experience_persone (proprietario, nome, creato_il, aggiornato_il) values (a, 'Vecchia 94', now() - interval '30 months', now() - interval '30 months') returning id into vecchia;
    insert into public.experience_persone (proprietario, nome, creato_il, aggiornato_il) values (a, 'Viva 94', now() - interval '30 months', now() - interval '30 months') returning id into pe;
    insert into public.experience_inviti (proprietario, persona_id, codice, saluto, firma, creato_il, aperto_il) values (a, pe, repeat('9', 32), 'V', 'A', now() - interval '30 months', now() - interval '1 month');
    perform public.pulisci_contatti_scaduti();
    perform growup_test.ok(not exists (select 1 from public.experience_persone where id = vecchia) and exists (select 1 from public.experience_persone where id = pe), '094: dopo 24 mesi senza niente si cancella; chi ha aperto un mese fa resta');
    delete from public.experience_persone where proprietario = a; delete from public.persone where id = li; delete from public.experience_impostazioni;
  end;

  -- ---- 095: Experience, il numero del Partner solo al primo telefono arrivato dal QR ----
  declare
    i1 uuid; i2 uuid; k text; g text; k2 text; g2 text; t1 text := repeat('a1', 16); t2 text := repeat('b2', 16); t3 text := repeat('c3', 16); x jsonb; n1 constant text := '390000000951'; n2 constant text := '390000000952';
  begin
    execute 'reset role'; insert into public.experience_impostazioni (partner_id, attiva) values (a, true);
    perform growup_test.come(u5);
    perform growup_test.deve_fallire('select public.experience_crea(null, ''Massimo'', ''Anna'', ''+39 000'')', '095: un numero scritto male non passa');
    i1 := public.experience_crea(null, 'Massimo Prova', 'Anna', n1); select codice, segno into k, g from public.experience_inviti where id = i1;
    i2 := public.experience_crea(null, 'Senza Numero', 'Anna'); select codice, segno into k2, g2 from public.experience_inviti where id = i2;
    perform growup_test.ok(g ~ '^[0-9a-f]{16}$' and g <> g2 and position(g in k) = 0, '095: ogni invito ha il suo segno, che dal codice non si ricava');
    perform growup_test.deve_fallire('update public.experience_inviti set numero = ''390000000999''', '095: il numero non si cambia direttamente');
    perform growup_test.deve_fallire('update public.experience_inviti set segno = repeat(''0'', 16)', '095: né il segno');
    perform growup_test.deve_fallire('select dal_qr from public.experience_inviti', '095: dal_qr non si legge');
    -- il primo telefono dal link: niente numero, neanche con un segno sbagliato o di un altro invito
    perform growup_test.come(null);
    x := public.experience_apri(k, t1);
    perform growup_test.ok(x = '{"stato":"primo","saluto":"Massimo","firma":"Anna"}', '095: dal link il primo telefono non riceve il numero');
    perform growup_test.ok(public.experience_apri(k, t1, g2) = x and public.experience_apri(k, t1, '') = x and public.experience_apri(k, t1, null) = x and public.experience_apri(k, t1, left(g, 15)) = x
                           and public.experience_apri(k, t1, repeat('0', 5000)) = x, '095: con un segno sbagliato nemmeno');
    -- un altro telefono, anche con il segno giusto
    perform growup_test.ok(public.experience_apri(k, t2, g) = '{"stato":"altro","firma":"Anna","entrato":false}', '095: un altro telefono non lo riceve neanche inquadrando il QR');
    perform growup_test.ok(public.experience_apri(k, t1) = x, '095: e il suo QR non cambia niente per il primo');
    -- «L'ho aperto io», poi il QR: il nuovo primo telefono sì, quello di prima no
    perform growup_test.come(u5); perform public.experience_riapri(i1); perform growup_test.come(null);
    x := public.experience_apri(k, t2, g);
    perform growup_test.ok(x = jsonb_build_object('stato', 'primo', 'saluto', 'Massimo', 'firma', 'Anna', 'numero', n1), '095: il primo telefono dal QR riceve il numero');
    perform growup_test.ok(public.experience_apri(k, t2) = x, '095: e anche riaprendo dal link');
    perform growup_test.ok(public.experience_apri(k, t1, g)->>'stato' = 'altro' and public.experience_apri(k, t1, g)::text !~ n1, '095: quello di prima non più');
    perform growup_test.come(u5); perform public.experience_riapri(i1); perform growup_test.come(null);
    perform growup_test.ok(not (public.experience_apri(k, t3) ? 'numero') and not (public.experience_apri(k, t2, g) ? 'numero'), '095: riaperto di nuovo, chi arriva dal link non eredita il QR di prima');
    perform growup_test.ok(public.experience_apri(k, t3, g)->>'numero' = n1, '095: se poi il primo telefono inquadra il QR, sì');
    perform growup_test.ok(public.experience_entra(k, t1, 'Laura', '000 000 0953', null, true, 1) = '{"stato":"ok"}' and public.experience_apri(k, t1, g)::text !~ n1, '095: chi è entrato dal link girato non lo riceve');
    perform growup_test.ok(not (public.experience_apri(k2, t1, g2) ? 'numero'), '095: senza numero scritto non arriva niente');
    perform growup_test.deve_fallire('select public.experience_numero(''1'', null)', '095: anon non cambia i numeri');
    perform growup_test.deve_fallire('select numero from public.experience_inviti', '095: anon non legge i numeri');
    -- cambiarlo e toglierlo
    execute 'reset role'; insert into public.experience_impostazioni (partner_id, attiva) values (r, true); perform growup_test.come(u6);
    perform growup_test.ok(growup_test.righe('select numero from public.experience_inviti') = 0 and position(n1 in public.copia_dati()::text) = 0 and position(g in public.copia_dati()::text) = 0, '095: l''admin e upline non lo vede, nemmeno nella copia');
    perform public.experience_numero(n1, n2);
    perform growup_test.come(u5);
    perform growup_test.ok((select numero from public.experience_inviti where id = i1) = n1, '095: né lo cambia');
    perform growup_test.deve_fallire(format('select public.experience_numero(%L, ''abc'')', n1), '095: cambiandolo si controlla');
    perform public.experience_numero(n1, n2);
    perform growup_test.ok((select numero from public.experience_inviti where id = i1) = n2 and (select numero is null from public.experience_inviti where id = i2), '095: cambia solo negli inviti fatti con quel numero');
    perform growup_test.come(null); perform growup_test.ok(public.experience_apri(k, t3)->>'numero' = n2, '095: e il primo telefono riceve quello nuovo');
    perform growup_test.come(u5); perform public.experience_numero(n2, null); perform growup_test.come(null);
    perform growup_test.ok(not (public.experience_apri(k, t3, g) ? 'numero'), '095: tolto, non lo riceve più');
    execute 'reset role'; update public.experience_impostazioni set attiva = false where partner_id = a; perform growup_test.come(null);
    perform growup_test.ok(public.experience_apri(k, t3, g) = '{"stato":"sconosciuto"}', '095: interruttore spento, il QR è chiuso');
    perform growup_test.come(u5); perform growup_test.deve_fallire('select public.experience_numero(null, null)', '095: né si cambia il numero');
    execute 'reset role'; delete from public.experience_persone where proprietario = a; delete from public.experience_impostazioni;
  end;

  -- ---- 096: le domande versione 2 (la 1 resta valida: la provano i controlli 090) ----
  declare
    i1 uuid; k text; j jsonb; n int; q int; t1 constant text := repeat('9a', 16);
    ok2 constant jsonb := '{"stato":"ok"}'; no2 constant jsonb := '{"stato":"non_valido"}';
  begin
    execute 'reset role'; insert into public.experience_impostazioni (partner_id, attiva) values (a, true);
    perform growup_test.come(u5); i1 := public.experience_crea(null, 'Massimo Prova', 'Anna'); select codice into k from public.experience_inviti where id = i1;
    perform growup_test.come(null); perform public.experience_apri(k, t1);
    -- due risposte dove se ne può dare una, scelte che non ci sono più, domande vuote o mancanti
    for j in select v::jsonb from unnest(array['[[0],[0,1],[0],[0],[0],[0]]', '[[3],[0],[0],[0],[0],[0]]', '[[0],[3],[0],[0],[0],[0]]', '[[0],[5],[0],[0],[0],[0]]', '[[0],[0],[4],[0],[0],[0]]', '[[0],[0],[0],[3],[0],[0]]',
      '[[0],[0],[0],[0],[3],[0]]', '[[0],[0],[0],[0],[0],[3]]', '[[0,1],[0],[0],[0],[0],[0]]', '[[0],[0],[0],[0,1],[0],[0]]', '[[0],[0],[0],[0],[0,1],[0]]', '[[0],[0],[0],[0],[0],[0,1]]', '[[0],[0],[1,1],[0],[0],[0]]',
      '[[0],[],[0],[0],[0],[0]]', '[[0],[0],[0],[0],[0]]', '[]', 'null']) v loop
      perform growup_test.ok(public.experience_rispondi(k, t1, j, 2) = no2, '096: versione 2, risposte non possibili rifiutate: ' || j::text);
    end loop;
    perform growup_test.ok(public.experience_rispondi(k, t1, null, 2) = no2 and public.experience_rispondi(k, t1, '[[0],[0],[0],[0],[0],[0]]', 0) = no2 and public.experience_rispondi(k, t1, '[[0],[0],[0],[0],[0],[0]]', 3) = no2
                           and public.experience_rispondi(k, t1, '[[0],[0],[0],[0],[0],[0]]', null) = no2, '096: senza risposte o con una versione che non esiste no');
    -- la versione 1 e poi la 2 dallo stesso telefono: resta l'ultima, con la sua versione
    perform growup_test.ok(public.experience_rispondi(k, t1, '[[3],[4,5],[0],[3],[3],[3]]', 1) = ok2, '096: la versione 1 si salva ancora');
    perform growup_test.ok(public.experience_rispondi(k, t1, '[[2],[2],[0,1,2,3],[2],[2],[2]]', 2) = ok2, '096: la versione 2 si salva, con tutti gli ambiti');
    execute 'reset role';
    perform growup_test.ok((select count(*) = 1 and bool_and(versione = 2 and risposte = '[[2],[2],[0,1,2,3],[2],[2],[2]]') from public.experience_risposte where invito_id = i1), '096: una riga sola, con le ultime risposte e la loro versione');
    -- ogni risposta possibile della versione 2
    for q in 0..5 loop for n in 0..(case when q = 2 then 3 else 2 end) loop
      perform growup_test.ok(public.experience_risposte_valide(jsonb_set('[[0],[0],[0],[0],[0],[0]]', array[q::text], jsonb_build_array(n)), 2), '096: domanda ' || (q + 1) || ', risposta ' || (n + 1)); end loop; end loop;
    perform growup_test.come(null); perform growup_test.deve_fallire('select public.experience_risposte_valide(''[]'', 2)', '096: anon non chiama il controllo interno');
    perform growup_test.come(u5); perform growup_test.deve_fallire('select public.experience_risposte_valide(''[]'', 2)', '096: né chi è entrato');
    execute 'reset role'; delete from public.experience_persone where proprietario = a; delete from public.experience_impostazioni;
  end;

  -- ---- Nessuna tabella senza RLS ----
  execute 'reset role';
  perform growup_test.ok(not exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity),
                         'RLS attiva su tutte le tabelle');

  raise exception 'FINE_CONTROLLI';   -- annulla tutti i dati di prova
  exception when others then
    if sqlerrm <> 'FINE_CONTROLLI' then raise; end if;
  end;
  raise notice 'TUTTI I CONTROLLI SUPERATI';
  perform set_config('growup_test.esito', 'superati', false);  -- solo se si arriva qui senza errori
end $test$;

drop schema growup_test cascade;

-- l'esito si legge dal blocco qui sopra: se un controllo è fallito (o non è partito), qui non c'è scritto «superati»
select case when current_setting('growup_test.esito', true) = 'superati' then 'TUTTI I CONTROLLI SUPERATI'
            else 'CONTROLLI NON COMPLETATI: guarda il primo errore qui sopra' end as esito;
