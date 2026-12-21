-- Notebooks, Quellen und Nachrichten. Jede Zeile gehört über user_id genau einem Nutzer.
--
-- Drei Dinge trennen die Nutzer voneinander:
-- 1. Row Level Security: sichtbar und änderbar sind nur Zeilen mit user_id = auth.uid().
-- 2. Der Fremdschlüssel (notebook_id, user_id): Quellen und Nachrichten können nur in einem
--    Notebook desselben Nutzers liegen. Eine fremde und eine erfundene Notebook-ID ergeben
--    denselben Fehler.
-- 3. Rechte pro Spalte: Was der Server nach einer Prüfung einträgt, kann ein Nutzer auch über
--    die Datenbank-API nicht setzen. Sonst könnte jemand sein Notebook auf einen fremden
--    File-Search-Store zeigen lassen, eine ungeprüfte Quelle auf „ready“ stellen oder Antworten
--    mit erfundenen Zitaten anlegen.

create extension if not exists moddatetime with schema extensions;

create table public.notebooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (title ~ '\S' and char_length(title) <= 120),
  -- Name des Stores bei Google. Leer, bis die erste Quelle importiert wird.
  file_search_store text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Ziel der Fremdschlüssel von sources und messages.
  unique (id, user_id)
);

create index notebooks_user_id_idx on public.notebooks (user_id);

create trigger notebooks_updated_at
  before update on public.notebooks
  for each row execute function extensions.moddatetime (updated_at);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  notebook_id uuid not null,
  user_id uuid not null default auth.uid(),
  -- Nur zur Anzeige. Der Speicherpfad enthält ihn nicht.
  filename text not null check (char_length(filename) between 1 and 255),
  -- Berechnet, damit niemand eine Quelle auf eine fremde Datei zeigen lassen kann.
  storage_path text not null generated always as (
    user_id::text || '/' || notebook_id::text || '/' || id::text || '.pdf'
  ) stored,
  size_bytes bigint not null check (size_bytes >= 0),
  page_count integer check (page_count > 0),
  status text not null default 'uploading'
    check (status in ('uploading', 'processing', 'ready', 'failed')),
  error_code text,
  -- Name des Dokuments im Store des Notebooks.
  file_search_document text,
  created_at timestamptz not null default now(),
  foreign key (notebook_id, user_id)
    references public.notebooks (id, user_id) on delete cascade,
  constraint sources_ready_is_complete
    check (status <> 'ready' or (page_count is not null and file_search_document is not null)),
  constraint sources_failed_has_error_code
    check ((status = 'failed') = (error_code is not null))
);

create index sources_notebook_id_idx on public.sources (notebook_id);

create table public.messages (
  -- Fortlaufend statt uuid: Frage und Antwort aus einem Insert haben dasselbe created_at.
  -- Die Reihenfolge im Verlauf ist die der id.
  id bigint generated always as identity primary key,
  notebook_id uuid not null,
  user_id uuid not null default auth.uid(),
  role text not null check (role in ('user', 'assistant')),
  -- Art der Antwort. Bei Fragen leer.
  kind text check (kind in ('answer', 'no_match', 'error')),
  content text not null,
  -- Liste aus { source_id, page, quoted_text }.
  citations jsonb not null default '[]' check (jsonb_typeof(citations) = 'array'),
  created_at timestamptz not null default now(),
  foreign key (notebook_id, user_id)
    references public.notebooks (id, user_id) on delete cascade,
  constraint messages_kind_only_for_assistant
    check ((role = 'assistant') = (kind is not null))
);

create index messages_notebook_id_idx on public.messages (notebook_id, id);

-- Rechte: Supabase gibt neuen Tabellen standardmäßig alle Rechte für anon und authenticated.
revoke all on public.notebooks, public.sources, public.messages from anon, authenticated;

grant select, delete on public.notebooks, public.sources, public.messages to authenticated;

grant insert (user_id, title), update (title) on public.notebooks to authenticated;
grant insert (user_id, notebook_id, filename, size_bytes) on public.sources to authenticated;
grant insert (user_id, notebook_id, role, content) on public.messages to authenticated;

-- Der Server mit dem geheimen Schlüssel: Verarbeitung der Quellen, Name des Stores und
-- Antworten mit geprüften Zitaten.
grant select, insert, update, delete
  on public.notebooks, public.sources, public.messages to service_role;

-- Row Level Security. (select auth.uid()) wird einmal pro Abfrage ausgewertet, nicht pro Zeile.
alter table public.notebooks enable row level security;
alter table public.sources enable row level security;
alter table public.messages enable row level security;

create policy "Eigene Notebooks" on public.notebooks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Eigene Quellen" on public.sources
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Nutzer legen nur Fragen an. Antworten schreibt der Server.
create policy "Eigene Nachrichten" on public.messages
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and role = 'user');
