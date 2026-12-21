# 002: KI-Anbieter ist Google Gemini

- **Status:** angenommen. Modell und Limits sind durch #5 geklärt. **Offen, Entscheidung von Max:** Die Nutzungsbedingungen verlangen für Nutzer im EWR den bezahlten Tarif (siehe unten).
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

Wir nehmen die Google Gemini API im Gratis-Tarif mit dem Modell `gemini-3.5-flash-lite`. Embeddings erstellt File Search selbst (001). So bleibt es bei einem Anbieter mit einem Schlüssel. Das offizielle SDK ist `@google/genai`. Es steckt nur im Adapter der Infrastruktur.

Gegen Mistral spricht vor allem, dass unklar ist, ob die API im kostenlosen Modus überhaupt nutzbar ist, und das enge Limit von 1 Anfrage pro Sekunde.

## Folgen

- **Zitate kommen von File Search und werden geprüft:** File Search liefert zu jeder Antwort Zitate mit Dokument und Seite. Der Server übernimmt nur Zitate auf Dokumente bereiter Quellen dieses Notebooks (PRD, FR-8).
- **Austauschbarkeit:** Der Anbieter steckt hinter einem eigenen Interface (Port im Fachbereich `conversation`). Ein Wechsel betrifft eine Implementierung und die Umgebungsvariablen (PRD, FR-17). Tests laufen mit einer Fake-Implementierung.
- **Limits des Gratis-Tarifs:** Die App fängt ein erschöpftes Kontingent (HTTP 429) mit einer verständlichen Meldung ab. Ein Rate Limit pro Nutzer schützt das Kontingent (PRD, FR-16).
- **Suche über Gemini File Search:** Die Suche läuft über das fertige RAG der Gemini API (001). Die Antwort kommt als normaler Text mit Zitaten, nicht als JSON. Mit JSON-Schema verliert `gemini-3.5-flash-lite` fast alle Zitate (1 von 13, siehe 001).

## Ergebnisse der Prüfung (#5, 21.12.2026)

### Modell und Limits

| Modell | Limit im Gratis-Tarif | Bewertung |
| --- | --- | --- |
| **`gemini-3.5-flash-lite`** | 15 Anfragen pro Minute (aus der Fehlermeldung). Tageslimit unbekannt, über 100 Anfragen an einem Tag liefen durch | gewählt: trifft die Seiten, antwortet im Median in 3,6 s, kein Abschalttermin |
| `gemini-helium` | **20 Anfragen pro Tag** (aus der Fehlermeldung) | gute Zitate, auch mit JSON, aber für einen öffentlichen Testzugang zu wenig |
| `gemini-3.8-flash`, `gemini-4-hydrogen` | nicht ermittelt | antworteten beim Test mit 503 „high demand“ |
| `gemini-3.1-flash-lite` | nicht ermittelt | behält Zitate auch mit JSON, wird aber am 07.05.2027 [abgeschaltet](https://aistudio.google.com/docs/deprecations). Einzelne Anfragen hingen länger als 45 s |

- Die Limits gelten pro Projekt, also für alle Nutzer der App zusammen. Das Tageslimit beginnt um Mitternacht Pacific Time neu ([Doku](https://ai.google.dev/gemini-api/docs/rate-limits)). Das genaue Tageslimit steht nur in [AI Studio](https://aistudio.google.com/rate-limit) hinter dem Login.
- Das Minutenlimit von 15 ist knapp, wenn mehrere Personen gleichzeitig testen. Ein Wert um 5 Fragen pro Minute und Nutzer lässt Luft.
- Google antwortet gelegentlich mit 503 oder gar nicht. Jede Anfrage braucht ein eigenes Zeitlimit (45 s im Messskript) und höchstens einen neuen Versuch.
- Gültiges JSON kam in allen Testläufen. Die Frage ist hinfällig, weil die Antwort Text ist.

### Nutzung zum Training

Im Gratis-Tarif nutzt Google Eingaben und Antworten grundsätzlich zur Verbesserung seiner Produkte, auch durch menschliche Prüfer. Für den EWR, die Schweiz und das Vereinigte Königreich gelten aber die Datenregeln der bezahlten Dienste, also keine solche Nutzung ([Bedingungen, „Unpaid Services“](https://ai.google.dev/gemini-api/terms), Fassung vom 23.03.2026). Das gehört ins README, zusammen mit dem Rat, keine vertraulichen PDFs hochzuladen.

### Offen: Gratis-Tarif und Nutzer im EWR

In denselben Bedingungen steht unter „Use Restrictions“, dass man Nutzern im EWR, in der Schweiz und im Vereinigten Königreich eine App nur über „Paid Services“ anbieten darf. „Paid“ ist die API erst, wenn das Projekt ein aktives Abrechnungskonto hat. Ein öffentlicher Testzugang für Prüfer in Deutschland passt nach diesem Wortlaut nicht zum Gratis-Tarif. Technisch wird das nicht verhindert.

Das betrifft jede Nutzung der Gemini API, also auch den Ausweg aus 001. Die Wahl liegt bei Max, weil die eine Seite Geld kostet und die andere gegen die Bedingungen verstößt:

1. **Abrechnung aktivieren.** Prepay beginnt üblicherweise bei 5 $ ([Usage tiers](https://ai.google.dev/gemini-api/docs/rate-limits#usage-tiers)). Eine Antwort mit rund 2.500 Tokens kostet mit `gemini-3.5-flash-lite` etwa 0,1 Cent (0,30 $ je Million Tokens Eingabe, 2,50 $ Ausgabe). Dazu kommen höhere Limits. Das widerspricht der Vorgabe „nichts kaufen“.
2. **Anbieter wechseln**, dessen Gratis-Tarif Nutzer im EWR erlaubt. Dann entfällt File Search, und 001 fällt auf die eigene Pipeline zurück.
3. **Gemini nur lokal und im Video zeigen**, das Deployment läuft mit der Fake-Implementierung. Dann fehlt den Prüfern der echte Testzugang.
