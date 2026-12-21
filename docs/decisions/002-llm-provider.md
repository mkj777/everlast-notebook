# 002: KI-Anbieter ist Mistral

- **Status:** angenommen, vorläufig
- **Datum:** 2026-12-21

## Kontext

Die App braucht ein Sprachmodell, das Fragen zu hochgeladenen PDFs beantwortet und dabei die verwendeten Abschnitte nennt. Je nachdem, wie die Suche entschieden wird (001, noch offen), braucht sie vielleicht auch Embeddings.

Die Vorgaben:
- **Kosten:** Ein kostenloser oder begrenzter Tarif soll reichen. Der Testzugang ist öffentlich, und es soll kein Budget nötig sein.
- **Modell:** Ein kleines, schnelles Modell genügt, denn die Antworten stützen sich auf Abschnitte, die wir mitschicken.
- **Claude scheidet aus.**
- **Ein Anbieter:** Wenn möglich soll ein einziger Anbieter für Chat und Embeddings reichen.

## Betrachtete Optionen

| Anbieter | Chat | Embeddings beim selben Anbieter | Bemerkung |
| --- | --- | --- | --- |
| Mistral (Gratis-Tarif „Experiment“) | kleine Modelle, zum Beispiel `mistral-small-latest` | ja, `mistral-embed` | Anbieter aus der EU, JSON-Ausgabe |
| Google Gemini (Gratis-Tarif) | Flash / Flash-Lite | ja | Eingaben im Gratis-Tarif können zum Training genutzt werden |
| Groq | kleine Llama- und Qwen-Modelle | nein | sehr schnell, passt aber nur zur reinen Volltextsuche |
| OpenRouter `:free`, Cloudflare Workers AI | viele Modelle | teils | enge Tageslimits, weniger verlässlich |

## Entscheidung

Wir nehmen Mistral mit einem kleinen Modell. Falls Embeddings nötig sind, nehmen wir `mistral-embed`. So bleibt es bei einem einzigen Anbieter mit einem Schlüssel und einem Gratis-Tarif.

## Folgen

- **Zitate bauen wir selbst:** Das Modell bekommt die Abschnitte mit kurzen IDs. Es antwortet als JSON: Text mit Zitatmarken plus die verwendeten IDs. Der Server prüft jede ID gegen die übergebenen Abschnitte (PRD, FR-8).
- **Austauschbarkeit:** Der Anbieter steckt hinter einem eigenen Interface (Port im Fachbereich `conversation`). Ein Wechsel betrifft eine Implementierung und die Umgebungsvariablen (PRD, FR-17). Tests laufen mit einer Fake-Implementierung.
- **Limits des Gratis-Tarifs:** Die App fängt ein erschöpftes Kontingent (HTTP 429) mit einer verständlichen Meldung ab. Ein Rate Limit pro Nutzer schützt das Kontingent (PRD, FR-16).
- **Noch zu prüfen:**
  - die aktuellen Limits des Gratis-Tarifs für Chat und Embeddings
  - ob Mistral Eingaben aus dem Gratis-Tarif zum Training nutzt (das betrifft die hochgeladenen PDFs, dann muss es ins README)
  - ob das kleine Modell verlässlich gültiges JSON liefert

  Das klärt der Test in US-010. Reicht das kleine Modell nicht, wird diese Entscheidung überarbeitet.
