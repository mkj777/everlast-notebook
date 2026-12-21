# 001: Suche in den Quellen über Gemini File Search

- **Status:** angenommen, vorläufig. Die Prüfung und Messung in #5 bestätigt oder kippt die Entscheidung.
- **Datum:** 2026-12-21

## Kontext

Zu jeder Frage muss die App die passenden Stellen in den PDFs eines Notebooks finden. Die Antwort zitiert diese Stellen, und ein Klick auf ein Zitat springt auf die richtige Seite im PDF. Der KI-Anbieter ist Google Gemini (002). Es wird nichts gekauft.

## Optionen

1. **Eigene RAG-Pipeline:** PDF-Text selbst zerlegen und mit Postgres-Volltextsuche plus pgvector durchsuchen, Embeddings von Gemini. Volle Kontrolle, aber viel eigener Code: Zerlegen, Embeddings, hybride Suche, Zusammenführen, Zitate zuordnen.
2. **Gemini File Search:** Googles fertiges RAG in der Gemini API. Es zerlegt die Dateien, erstellt die Embeddings, sucht und liefert Zitate mit Seitenzahl (`page_number`). Speicher und Embeddings bei der Suche sind kostenlos, im Gratis-Tarif bis 1 GB pro Projekt.
3. **Ganze PDFs an das Modell:** keine Suche, aber teuer im Kontingent und ohne verlässliche Stellen für die Zitate.

## Entscheidung

Option 2: Wir nutzen Gemini File Search. Was es schon gut gibt, bauen wir nicht neu. Die gesparte Zeit fließt in das, was die Aufgabe bewertet:
- saubere Architektur
- Sicherheit
- Prüfung der Zitate
- Tests
- eine Messung der Suchqualität

Sie bestätigt, dass die fertige Lösung für unsere PDFs reicht.

## Folgen

- **Ein File-Search-Store pro Notebook.** Fragen suchen nur im Store des aktuellen Notebooks. Ein Fehler in einem Metadaten-Filter kann deshalb keine Stellen aus fremden Notebooks liefern. Löschen ist einfach: Mit dem Notebook verschwindet sein Store, mit einer Quelle ihr Dokument im Store. Erlaubt das Projekt nicht genug Stores, nehmen wir einen Store pro Nutzer mit dem Filter `notebook_id`, und Tests sichern ihn ab (#5 prüft das).
- **Port statt fester Bindung.** Die Suche ist ein Port im Fachbereich `retrieval`. Der Adapter für File Search ist austauschbar gegen eine eigene Pipeline (Option 1), und Tests laufen mit einer Fake-Implementierung.
- **Keine eigene Tabelle für Abschnitte.** Die Datenbank speichert pro Notebook den Namen des Stores und pro Quelle den Namen des Dokuments darin.
- **Zitate bleiben geprüft.** Der Server übernimmt nur Zitate, deren Dokument zu einer bereiten Quelle dieses Notebooks gehört. Sie werden mit Quelle, Seite und Textausschnitt gespeichert, damit sie nach dem Neuladen funktionieren.
- **Hervorhebung im Viewer.** Seite und Text des Zitats kommen von File Search. Der Viewer sucht diesen Text im Textlayer von pdf.js auf der Seite.
- **Eigene Prüfung bleibt.** Die Datei wird vor dem Import auf Typ, Größe, Seitenzahl und lesbaren Text geprüft, so wie im PRD beschrieben.
- **Daten bei Google.** Die PDFs liegen im Store bei Google, bis wir sie löschen. Das steht im README, zusammen mit der Frage nach der Nutzung zum Training (002).

## Ausweg

Fällt eine dieser Prüfungen in #5 durch, gilt Option 1 mit Postgres-Volltextsuche, pgvector und Gemini-Embeddings:
- File Search ist mit einem Gratis-Schlüssel ohne Abrechnung nicht nutzbar
- `page_number` fehlt bei PDFs
- die Treffer im Testsatz sind deutlich zu schlecht
