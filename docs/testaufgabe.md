# Testaufgabe: NotebookLM-Klon

_Wortlaut der Aufgabe von Everlast AI, heruntergeladen am 21.12.2026. Angepasst ist nur die Formatierung. Wie dieses Projekt die Anforderungen umsetzt, steht im [PRD](../tasks/prd-everlast-notebook.md)._

---

Aufgabe für Entwickler

Baue einen eigenen kleinen NotebookLM: Man lädt Dokumente hoch, stellt Fragen dazu und bekommt Antworten, die auf die Stellen in den Quellen verweisen. Du hast keine feste Frist. Nimm dir die Zeit, die du für ein sauberes Ergebnis brauchst.

## Was die Anwendung können soll

- Notebooks anlegen, umbenennen und löschen
- Quellen (PDFs) in ein Notebook hochladen. Die Anwendung verarbeitet sie so, dass man Fragen dazu stellen kann
- Fragen zu den Quellen eines Notebooks stellen und eine Antwort mit Zitaten bekommen
- Von einem Zitat direkt an die passende Stelle in der Quelle springen
- Folgefragen im selben Verlauf stellen
- Nach dem Neuladen der Seite ist alles noch da
- Ein Login, damit jeder Nutzer nur seine eigenen Notebooks sieht
- Fehlerfälle werden verständlich angezeigt, zum Beispiel eine kaputte Datei oder keine passende Stelle in den Quellen
- Die Anwendung ist auch auf dem Handy benutzbar

Sprache, Framework, Datenbank und KI-Anbieter wählst du selbst. Was nicht in dieser Liste steht, erwarten wir nicht.

## KI-Werkzeuge sind ausdrücklich erlaubt

Du darfst mit Claude Code, Cursor, Codex oder anderen Agenten arbeiten. Uns interessiert, wie du sie steuerst: wie du das Ziel vorgibst, den Umfang schneidest und das Ergebnis selbst prüfst. Spuren davon im Repo, etwa eine CLAUDE.md oder AGENTS.md, sind willkommen.

## Worauf wir achten

- Codequalität und Tests
- Werkzeugwahl: wo du auf bewährte Bibliotheken setzt und wo du selbst baust
- Sicherheit, zum Beispiel beim Login und beim Umgang mit hochgeladenen Dateien
- Dokumentation: Wie startet man das Projekt, und wie führt man die Tests aus?
- Verständnis der Aufgabe und Arbeit mit den KI-Werkzeugen
- Architektur: klare Aufteilung, nachvollziehbare Entscheidungen

Wir lesen auch den Git-Verlauf. Arbeite deshalb in nachvollziehbaren Commits und nicht in einem einzigen.

## Was du abgibst

Die Abgabe läuft über den persönlichen Link aus unserer Mail. Dort trägst du ein:

1. Den Link zum GitHub-Repository. Am einfachsten ist ein öffentliches Repo.
2. Den Link zur laufenden Anwendung, also dein Deployment
3. Einen Testzugang mit Benutzername und Passwort, mit dem wir uns einloggen können
4. Den Link zu einem Loom-Video. Darin zeigst du die Anwendung kurz und erklärst, wie du vorgegangen bist. Zeig uns dabei auch deinen Arbeitsablauf mit den KI-Werkzeugen: In welcher Umgebung arbeitest du (zum Beispiel Terminal, IDE oder Desktop-App), und wie steuerst du die Agenten? Das Video muss ohne Anmeldung abrufbar sein.

Direkt nach der Abgabe prüfen wir automatisch, ob alle Links erreichbar sind. Geht einer nicht, bekommst du eine Mail mit dem Hinweis und kannst nachbessern.

Bei Fragen antworte einfach auf unsere Mail.
