-- Privater Bucket für die PDFs, Pfad: {user_id}/{notebook_id}/{source_id}.pdf
-- Größe und MIME-Typ sind nur die erste Hürde. Den Inhalt prüft der Server nach dem Upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sources', 'sources', false, 20 * 1024 * 1024, array['application/pdf']);

-- Bewusst ohne Policy für Insert und Update: Hochgeladen wird nur über eine signierte URL, die der
-- Server mit dem geheimen Schlüssel für sources.storage_path ausstellt, ohne upsert. Dürften Nutzer
-- selbst signieren, bekämen sie auch eine URL mit upsert. Die gilt zwei Stunden, umgeht die
-- Policies und könnte eine schon geprüfte Datei überschreiben.
create policy "Eigene PDFs lesen" on storage.objects
  for select to authenticated
  using (bucket_id = 'sources' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Solange eine Quelle verarbeitet wird oder bereit ist, bleibt ihre Datei liegen. Sonst ließe sich
-- die geprüfte Datei löschen und über die noch gültige signierte URL durch eine andere ersetzen.
-- Daraus folgt für die App:
-- - Vor dem Lesen der Datei setzt der Server den Status auf „processing“.
-- - Beim Löschen kommt zuerst die Quelle oder das Notebook dran, danach die Datei.
create policy "Eigene PDFs löschen" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'sources'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.sources
      where sources.storage_path = objects.name
        and sources.status in ('processing', 'ready')
    )
  );
