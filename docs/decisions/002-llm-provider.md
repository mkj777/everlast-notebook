# 002: KI-Anbieter ist Google Gemini

- **Status:** angenommen, vorläufig
- **Datum:** 2026-12-21. Eine erste Fassung vom selben Tag nannte Mistral. Sie wurde verworfen, die Gründe stehen unten.

## Kontext

Die App braucht ein Sprachmodell, das Fragen zu hochgeladenen PDFs beantwortet und dabei die verwendeten Abschnitte nennt. Je nachdem, wie die Suche entschieden wird (001, noch offen), braucht sie vielleicht auch Embeddings.

Die Vorgaben:
- **Kosten:** Ein kostenloser oder begrenzter Tarif soll reichen. Der Testzugang ist öffentlich, und es wird nichts gekauft.
- **Modell:** Ein kleines, schnelles Modell genügt, denn die Antworten stützen sich auf Abschnitte, die wir mitschicken.
- **Claude scheidet aus.**
- **Ein Anbieter:** Wenn möglich soll ein einziger Anbieter für Chat und Embeddings reichen.

## Betrachtete Optionen

| Anbieter | Chat | Embeddings beim selben Anbieter | Bemerkung |
| --- | --- | --- | --- |
| Google Gemini API (Gratis-Tarif) | Flash / Flash-Lite | ja (`gemini-embedding-001` oder Nachfolger) | JSON nach Schema, Tool-Aufrufe, sehr großes Kontextfenster |
| Mistral (Gratis-Tarif „Experiment“) | kleine Modelle | ja, `mistral-embed` | nur 1 Anfrage pro Sekunde. Eine Fassung der Doku sagt, der kostenlose Modus enthalte keine API-Nutzung |
| Groq | kleine Llama- und Qwen-Modelle | nein | passt nur zur reinen Volltextsuche |
| OpenRouter `:free`, Cloudflare Workers AI | viele Modelle | teils | enge Tageslimits, weniger verlässlich |

## Entscheidung

Wir nehmen die Google Gemini API im Gratis-Tarif mit einem Flash- oder Flash-Lite-Modell. Falls Embeddings nötig sind, kommen sie von Googles Embedding-Modell. So bleibt es bei einem Anbieter mit einem Schlüssel. Das offizielle SDK ist `@google/genai`. Es steckt nur im Adapter der Infrastruktur.

Gegen Mistral spricht vor allem, dass unklar ist, ob die API im kostenlosen Modus überhaupt nutzbar ist, und das enge Limit von 1 Anfrage pro Sekunde.

## Folgen

- **Zitate bauen wir selbst:** Das Modell bekommt die Abschnitte mit kurzen IDs. Es antwortet als JSON nach Schema (`responseSchema`): Text mit Zitatmarken plus die verwendeten IDs. Der Server prüft jede ID gegen die übergebenen Abschnitte (PRD, FR-8).
- **Austauschbarkeit:** Der Anbieter steckt hinter einem eigenen Interface (Port im Fachbereich `conversation`). Ein Wechsel betrifft eine Implementierung und die Umgebungsvariablen (PRD, FR-17). Tests laufen mit einer Fake-Implementierung.
- **Limits des Gratis-Tarifs:** Die App fängt ein erschöpftes Kontingent (HTTP 429) mit einer verständlichen Meldung ab. Ein Rate Limit pro Nutzer schützt das Kontingent (PRD, FR-16).
- **Kein fertiges RAG von Google:** Die Gemini API bietet mit „File Search“ ein fertiges RAG. Wir nutzen es nicht, weil die eigene Pipeline Teil der Aufgabe ist (001). Ebenso nutzen wir nicht das Verfahren, ganze PDFs direkt an das Modell zu geben. 001 vergleicht es nur als Option.
- **Noch zu prüfen:**
  - die aktuellen Limits pro Modell für Chat und Embeddings (Anfragen pro Minute und pro Tag). Google veröffentlicht sie nicht mehr vollständig in der Doku, sie stehen in Google AI Studio
  - ob Eingaben im Gratis-Tarif zum Training genutzt werden. Nach den Zusatzbedingungen der Gemini API gelten für Nutzer im EWR, in der Schweiz und im Vereinigten Königreich wohl die Datenregeln der bezahlten Dienste. Das ist zu bestätigen und gehört ins README
  - ob das gewählte Modell verlässlich gültiges JSON liefert

  Das klärt der Test in US-010. Reicht das Modell nicht, wird diese Entscheidung überarbeitet.
