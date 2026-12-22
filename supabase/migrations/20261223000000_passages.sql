-- Eigene Suche statt Gemini File Search (#63): Jede Datei liegt in Abschnitten mit ihren Vektoren hier.
-- Zahlen und Gründe stehen in docs/decisions/001-retrieval.md.
--
-- Beim Merge geht der neue Code womöglich kurz vor dieser Migration live. Fragen klappen auch dann: Fehlen die
-- Abschnitte einer Datei, liest die App das PDF neu. Genauso kommen die Dateien von früher hierher.

create extension if not exists vector with schema extensions;

create table public.passages (
  -- Wem der Abschnitt gehört, steht an der Quelle. Mit ihr verschwindet er.
  source_id uuid not null references public.sources (id) on delete cascade,
  -- Gezählt ab 0. Nummer 0 kommt beim Speichern zuletzt: Gibt es sie, ist die Datei vollständig.
  position integer not null check (position >= 0),
  page integer not null check (page > 0),
  -- Bytes und nicht Zeichen: Japanisch braucht drei pro Zeichen, und die Grenzen unten rechnen mit der Zeilengröße.
  content text not null check (octet_length(content) between 1 and 1100),
  -- halfvec braucht mit 2 Bytes pro Zahl halb so viel Platz wie vector.
  embedding extensions.halfvec(768) not null,
  primary key (source_id, position)
)
-- Eine Zeile hat höchstens rund 2,7 KB. Ohne diese Angabe läge jeder Vektor in einer zweiten Tabelle, und die Suche
-- müsste ihn dort einzeln holen.
with (toast_tuple_target = 8160);

-- Bewusst ohne Index auf den Vektoren: Gesucht wird nur in den Dateien eines Notebooks. Die findet schon der
-- Primärschlüssel, und der Vergleich mit allen ihren Abschnitten übersieht nichts.

-- Nutzer lesen nur. Was hier steht, geht an das Modell und in die Zitate, deshalb schreibt allein der Server.
alter table public.passages enable row level security;
revoke all on public.passages from anon, authenticated;
grant select on public.passages to authenticated;
grant select, insert, delete on public.passages to service_role;

create policy "Abschnitte eigener Quellen" on public.passages
  for select to authenticated
  using (source_id in (select id from public.sources where user_id = (select auth.uid())));

-- Der Gratis-Tarif von Supabase schaltet die Datenbank ab 500 MB auf „nur lesen“, dann ginge gar nichts mehr.
-- 130.000 Abschnitte sind rund 350 MB. Gezählt werden Zeilen und nicht Bytes, denn die Tabelle wird durch
-- Löschen nicht kleiner, ihr Platz lässt sich aber wieder benutzen. Ein Nutzer bekommt höchstens die Hälfte,
-- sonst könnte einer allein alle anderen am Hochladen hindern. Ein volles Notebook passt auch so hinein.
--
-- Die App fragt auch vorher, ob noch Platz ist, bevor sie für eine Datei von früher Vektoren bezahlt.
create function public.passages_room(in_source uuid, wanted integer)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select count(*) from public.passages) + wanted <= 130000 and (
    select count(*)
    from public.passages as p
    join public.sources as s on s.id = p.source_id
    where s.user_id = (select user_id from public.sources where id = in_source)
  ) + wanted <= 65000;
$$;

revoke execute on function public.passages_room from public, anon, authenticated;
grant execute on function public.passages_room to service_role;

create function public.limit_passages() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Alle neuen Zeilen gehören zu einer Datei, die App speichert immer nur eine auf einmal.
  if not public.passages_room((select source_id from added limit 1), 0) then
    raise exception 'passages_full';
  end if;
  return null;
end;
$$;

revoke execute on function public.limit_passages from public, anon, authenticated;

create trigger passages_limit
  after insert on public.passages
  referencing new table as added
  for each statement execute function public.limit_passages();

-- Die Abschnitte, die für eine Frage infrage kommen: die besten 150 aus allen Dateien, dazu aus jeder der
-- Anfang und ihre besten vier. Was davon das Modell bekommt, entscheidet die App. Bei mehreren Fragen zählt die,
-- zu der ein Abschnitt am besten passt.
--
-- Läuft mit den Rechten des Nutzers. Fremde Dateien findet er also auch dann nicht, wenn er ihre ID kennt.
create function public.search_passages(in_sources uuid[], questions text[])
returns table (source_id uuid, "position" integer, page integer, content text, distance double precision)
language sql
stable
set search_path = ''
as $$
  -- Erst nur Nummern und Abstände sortieren, der Text kommt am Ende dazu.
  with measured as (
    select p.source_id, p.position,
      -- Mit „select“ wird jeder Vektor einmal aus dem Text gelesen und nicht für jede Zeile neu.
      least(
        p.embedding operator(extensions.<=>) (select questions[1]::extensions.halfvec(768)),
        p.embedding operator(extensions.<=>) (select questions[2]::extensions.halfvec(768))
      ) as distance
    from public.passages as p
    where p.source_id = any (in_sources)
  ),
  placed as (
    select *,
      row_number() over (order by m.distance, m.source_id, m.position) as place,
      row_number() over (partition by m.source_id order by m.distance, m.position) as place_in_source
    from measured as m
  )
  select p.source_id, p.position, p.page, p.content, placed.distance
  from placed
  join public.passages as p using (source_id, position)
  where placed.place <= 150 or placed.place_in_source <= 4 or placed.position = 0
  order by placed.distance;
$$;

revoke execute on function public.search_passages from public, anon;
grant execute on function public.search_passages to authenticated;

-- Ein Dokument bei Google gehört nicht mehr dazu. Die Spalte bleibt, bis die alten Stores gelöscht sind.
alter table public.sources
  drop constraint sources_ready_is_complete,
  add constraint sources_ready_is_complete check (status <> 'ready' or page_count is not null);

-- Höchstens 30 Dateien pro Notebook, so weit ist die Suche gemessen. Fehlgeschlagene zählen mit, bis der
-- Nutzer sie entfernt. Sonst ist die Funktion dieselbe wie in der Migration higher_upload_limits.
create or replace function public.limit_uploads() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_attempts integer;
begin
  -- Einer nach dem anderen. Sonst sehen gleichzeitige Uploads einander nicht und passen alle noch hinein.
  perform pg_advisory_xact_lock(hashtext('public.limit_uploads'));

  insert into public.upload_attempts as known (user_id) values (new.user_id)
  on conflict (user_id) do update set
    attempts = case when known.window_start < now() - interval '1 hour' then 1 else known.attempts + 1 end,
    window_start = case when known.window_start < now() - interval '1 hour' then now() else known.window_start end
  returning attempts into current_attempts;

  if current_attempts > 100 then
    raise exception 'too_many_uploads';
  end if;
  if (select count(*) from public.sources where notebook_id = new.notebook_id) > 30 then
    raise exception 'notebook_full';
  end if;
  if (select sum(size_bytes) from public.sources where user_id = new.user_id) > 300 * 1024 * 1024 then
    raise exception 'user_storage_full';
  end if;
  if (select sum(size_bytes) from public.sources) > 800 * 1024 * 1024 then
    raise exception 'app_storage_full';
  end if;
  return null;
end;
$$;
