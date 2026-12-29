-- ============================================================
-- Growup Team — per TOGLIERE la 096 (le domande versione 2 di Experience). Si incolla nell'SQL Editor di Supabase.
-- PRIMA il Revert della PR (la pagina nuova manda la versione 2), poi questo file. Le risposte già date non si perdono: quelle della
-- versione 2 restano nel database, ma l'app di prima non le mostra.
-- ============================================================
create or replace function public.experience_risposte_valide(p_risposte jsonb, p_versione int)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  scelte int[] := array[4, 6, 4, 4, 4, 4];   -- quante scelte ha ogni domanda
  massimo int[] := array[1, 2, 4, 1, 1, 1];  -- quante se ne possono dare
  una jsonb;
  k int;
begin
  if p_versione is distinct from 1 or p_risposte is null or jsonb_typeof(p_risposte) <> 'array' or length(p_risposte::text) > 200 then
    return false;
  end if;
  if jsonb_array_length(p_risposte) <> 6 then
    return false;
  end if;
  for k in 1..6 loop
    una := p_risposte -> (k - 1);
    if jsonb_typeof(una) <> 'array' then
      return false;
    end if;
    if jsonb_array_length(una) not between 1 and massimo[k]
       or exists (select 1 from jsonb_array_elements(una) x where jsonb_typeof(x) <> 'number' or x::text !~ '^[0-9]$')
       or (select count(distinct x::text) from jsonb_array_elements(una) x) <> jsonb_array_length(una) then
      return false;
    end if;
    if exists (select 1 from jsonb_array_elements(una) x where (x::text)::int >= scelte[k]) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

revoke execute on function public.experience_risposte_valide(jsonb, int) from public, anon, authenticated;
