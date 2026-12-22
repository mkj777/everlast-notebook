-- Fragen stellen: welche Antwort zu welcher Frage gehört, und wie oft gefragt werden darf.

alter table public.messages
  -- Höchstens eine Antwort pro Frage. Ein Lauf, der zu spät fertig wird, kann keine zweite anhängen.
  add column answer_to bigint unique references public.messages (id) on delete cascade,
  -- Wann der Server zuletzt begonnen hat, die Frage zu beantworten. Stirbt er dabei, fehlt die Antwort. An
  -- der Zeit erkennt die App, dass niemand mehr daran arbeitet.
  add column asked_at timestamptz,
  -- Dieselbe Grenze wie in src/modules/conversation/domain/question.ts. Nutzer erreichen die Tabelle auch
  -- ohne unsere App.
  add constraint messages_question_length
    check (role <> 'user' or char_length(content) between 1 and 1000);

-- Eine Zeile pro Anfrage an das Modell, höchstens eine Minute alt. Gezählt wird hier und nicht im
-- Arbeitsspeicher, weil Vercel mehrere Instanzen startet. Und nicht in messages, weil Löschen den Zähler
-- nicht zurücksetzen darf.
create table public.question_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index question_attempts_user_id_idx on public.question_attempts (user_id);

-- Nur der Server mit dem geheimen Schlüssel zählt.
alter table public.question_attempts enable row level security;
revoke all on public.question_attempts from anon, authenticated;
grant select, insert, delete on public.question_attempts to service_role;

-- Nimmt eine Frage an, oder mit retry_of eine schon gestellte ohne brauchbare Antwort. Lehnt sie ab, ändert
-- sich nichts, und der Grund steht als Text im Fehler:
--   not_found   das Notebook oder die Frage gibt es für diesen Nutzer nicht
--   busy        im Notebook läuft noch eine Antwort, zum Beispiel nach doppeltem Absenden
--   user_limit  zu viele Fragen dieses Nutzers in einer Minute
--   app_limit   zu viele Fragen aller Nutzer zusammen
create function public.start_answer(
  asking_user uuid,
  in_notebook uuid,
  question text,
  retry_of bigint,
  seconds_per_answer integer,
  per_user integer,
  for_everyone integer
) returns public.messages
language plpgsql
set search_path = ''
as $$
declare
  started public.messages;
begin
  -- Die Sperre lässt gleichzeitige Fragen im selben Notebook nacheinander durch.
  perform from public.notebooks
    where id = in_notebook and user_id = asking_user
    for no key update;
  if not found then
    raise exception 'not_found';
  end if;

  if exists (
    select from public.messages as asked
    where asked.notebook_id = in_notebook
      and asked.asked_at > now() - make_interval(secs => seconds_per_answer)
      and not exists (select from public.messages where answer_to = asked.id)
  ) then
    raise exception 'busy';
  end if;

  if retry_of is null then
    insert into public.messages (user_id, notebook_id, role, content, asked_at)
    values (asking_user, in_notebook, 'user', question, now())
    returning * into started;
  else
    delete from public.messages
    where answer_to = retry_of and notebook_id = in_notebook and kind = 'error';

    update public.messages as asked set asked_at = now()
    where asked.id = retry_of
      and asked.notebook_id = in_notebook
      and asked.role = 'user'
      and not exists (select from public.messages where answer_to = retry_of)
    returning * into started;
    if started.id is null then
      raise exception 'not_found';
    end if;
  end if;

  -- Gezählt wird nacheinander, sonst sehen gleichzeitige Fragen einander nicht.
  perform pg_advisory_xact_lock(hashtext('public.question_attempts'));
  delete from public.question_attempts where attempted_at < now() - interval '1 minute';
  if (select count(*) from public.question_attempts where user_id = asking_user) >= per_user then
    raise exception 'user_limit';
  end if;
  if (select count(*) from public.question_attempts) >= for_everyone then
    raise exception 'app_limit';
  end if;
  insert into public.question_attempts (user_id) values (asking_user);

  return started;
end;
$$;

revoke execute on function public.start_answer from public, anon, authenticated;
grant execute on function public.start_answer to service_role;
