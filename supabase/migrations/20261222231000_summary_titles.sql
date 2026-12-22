-- Der Titelvorschlag jeder Datei. Welche Datei die erste ist, steht erst fest, wenn alle davor bereit oder
-- gescheitert sind. Dann kann die Zusammenfassung schon länger fertig sein.
alter table public.summaries
  add column title text check (char_length(title) between 1 and 120);
