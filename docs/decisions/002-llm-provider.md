# 002: KI-Anbieter ist Google Gemini

- **Status:** angenommen. Modell geklärt durch #5. Seit dem 22.12.2026 läuft Gemini mit Abrechnung in Tier 1, siehe [Mit Abrechnung](#mit-abrechnung-tier-1-22122026-49). Was unten über den Gratis-Tarif steht, ist überholt und bleibt zum Nachlesen.
- **Datum:** 2026-12-21. Eine erste Fassung vom selben Tag nannte Mistral. Sie wurde verworfen, die Gründe stehen unten.

## Kontext

Die App braucht ein Sprachmodell, das Fragen zu hochgeladenen PDFs beantwortet und dabei die verwendeten Abschnitte nennt. Je nachdem, wie die Suche entschieden wird (001, noch offen), braucht sie vielleicht auch Embeddings.

Die Vorgaben:
- **Kosten:** Ein kostenloser oder begrenzter Tarif soll reichen. Der Testzugang ist öffentlich, und es wird nichts gekauft.
- **Modell:** Ein kleines, schnelles Modell genügt, denn die Antworten stützen sich auf Abschnitte, die wir mitschicken.
- **Claude scheidet aus.**
- **Ein Anbieter:** Wenn möglich soll ein einziger Anbieter für Chat und Embeddings reichen.

## Mit Abrechnung: Tier 1 (22.12.2026, #49)

**Entscheidung von Max:** Das Gemini-Projekt bekommt ein Abrechnungskonto. Modell und Anbieter bleiben. Das ersetzt die [Entscheidung vom 21.12.](#gratis-tarif-und-nutzer-im-ewr) für den Gratis-Tarif.

**Gründe:**
- 15 Anfragen pro Minute für alle zusammen sind zu wenig, wenn mehrere Personen gleichzeitig testen. Sie teilen sich ein Konto.
- Die Bedingungen erlauben eine App für Nutzer im EWR nur über „Paid Services“. Das sind Aufrufe über ein Projekt mit aktivem Abrechnungskonto ([Bedingungen](https://ai.google.dev/gemini-api/terms), Fassung vom 23.03.2026). Damit ist die Bedingung erfüllt.

**Limits:**

| | Google, Tier 1 | Unsere App |
| --- | --- | --- |
| Anfragen pro Minute | 4.000 | 30 Fragen pro Nutzer, 100 für alle |
| Tokens pro Minute | 4 Mio. | – |
| Anfragen pro Tag | 150.000 | – |

- Die Anfragen und Tokens gelten für `gemini-3.5-flash-lite` und stehen nur in AI Studio hinter dem Login (Stand 22.12.2026). Unsere Grenzen liegen weit darunter. Für die Embeddings gelten eigene Limits. 36 Dateien auf einmal, zwei davon mit 300 Seiten, liefen ohne Fehler durch.
- Google begrenzt in Tier 1 zusätzlich die Ausgaben: 10 $ in zehn Minuten und 250 $ im Monat ([Doku](https://ai.google.dev/gemini-api/docs/rate-limits)).
- Unsere Grenzen schützen jetzt vor Missbrauch und Kosten, nicht mehr das Kontingent.

**Kosten** ([Preise](https://ai.google.dev/gemini-api/docs/pricing), Stand 22.12.2026):
- **Antwort (seit #63):** 0,30 $ je Million Tokens Eingabe, 2,50 $ Ausgabe, das Nachdenken zählt als Ausgabe. Gemessen sind es im Mittel 0,33 Cent, von 0,14 Cent bei drei kurzen Dateien bis 0,42 Cent bei 30. Die teuerste Frage kostete 0,72 Cent. Mit File Search waren es rund 0,2 Cent.
- **Höchstens pro Antwort:** 27.000 Zeichen Abschnitte, 6.000 Überblick, 15.000 Verlauf und 4.096 Tokens Ausgabe sind rund 1,5 Cent, mit zweitem Versuch 3 Cent. Text, der ungewöhnlich viele Tokens braucht, etwa lange Zahlenreihen, kommt auf bis zu 5 Cent.
- **Hochladen:** 0,15 $ je Million Tokens für die Embeddings. Bei geschätzt 500 Tokens pro Seite kostet ein PDF mit 300 Seiten gut 2 Cent. Die App nimmt höchstens drei Millionen Zeichen pro PDF an, gezählt in Bytes, also eine Million bei Japanisch. Das sind rund 15 Cent. Vor jedem Abschnitt geht der Dateiname mit. Wer beides ausreizt, kommt auf rund 25 Cent, mit lauter Ziffern rechnerisch auf bis zu 60 Cent. Gespeichert und gesucht wird in Supabase, kostenlos.
- **Zusammenfassen (#59):** ein Aufruf pro Datei mit höchstens rund 7.000 Tokens, also unter 0,3 Cent. Der Überblick macht jede Frage um rund 500 Tokens länger, das sind 0,015 Cent.
- **Obergrenze:** 100 Fragen pro Minute kosten rechnerisch rund 20 $ pro Stunde. Wer es darauf anlegt, kommt schon mit einem Konto auf 60 $ pro Stunde, mehr lässt Google nicht zu ([Audit 3](../security/audit-03-ai-and-deployment.md), Fund 5). Deshalb gehört ein Ausgabenlimit pro Monat dazu. Max stellt es in AI Studio ein. Laut Doku greift es mit bis zu zehn Minuten Verzögerung.

**Leeres Guthaben und erreichtes Ausgabenlimit:** Google nimmt keine Anfragen mehr an. Fragen und neue PDFs scheitern, alles Gespeicherte bleibt lesbar. Chat und Upload sagen dann, dass die KI gerade nicht verfügbar ist, und raten nicht zu einem Versuch in einer Minute.

| Fall | Antwort von Google | Beleg |
| --- | --- | --- |
| Guthaben leer | HTTP 402, „Your prepayment credits are depleted“ | [Doku](https://aistudio.google.com/docs/billing), [Ankündigung](https://discuss.ai.google.dev/t/api-update-depleted-prepay-credits-now-return-http-402-instead-of-429/183654) |
| Ausgabenlimit erreicht | HTTP 429 wie beim Minutenlimit, mit dem Text „exceeded its monthly spending cap“ | nur Berichte im Forum ([Projekt](https://discuss.ai.google.dev/t/gemini-api-429-monthly-spending-cap-exceeded-despite-tier-1-and-prepaid-balance/179506), [Konto](https://discuss.ai.google.dev/t/urgent-billing-spend-cap-malfunction-ai-studio/146350)), die Doku nennt keinen Code |

Beide Fälle sind nur mit einem Test-Double geprüft. Ändert Google den Text beim Ausgabenlimit, erscheint wieder die Meldung zum Minutenlimit.

**Datenschutz:** Für bezahlte Dienste nutzt Google Eingaben und Antworten nicht zur Verbesserung seiner Produkte. Zur Erkennung von Missbrauch speichert es sie für begrenzte Zeit, eine Dauer nennen die Bedingungen nicht. `store: false` bleibt nötig: Sonst liegen Frage und Antwort jetzt 55 Tage bei Google statt einen ([Doku](https://aistudio.google.com/docs/interactions-overview)).

## Betrachtete Optionen

| Anbieter | Chat | Embeddings beim selben Anbieter | Bemerkung |
| --- | --- | --- | --- |
| Google Gemini API (Gratis-Tarif) | Flash / Flash-Lite | ja (`gemini-embedding-001` oder Nachfolger) | JSON nach Schema, Tool-Aufrufe, sehr großes Kontextfenster |
| Mistral (Gratis-Tarif „Experiment“) | kleine Modelle | ja, `mistral-embed` | nur 1 Anfrage pro Sekunde. Eine Fassung der Doku sagt, der kostenlose Modus enthalte keine API-Nutzung |
| Groq | kleine Llama- und Qwen-Modelle | nein | passt nur zur reinen Volltextsuche |
| OpenRouter `:free`, Cloudflare Workers AI | viele Modelle | teils | enge Tageslimits, weniger verlässlich |

## Entscheidung (21.12.2026)

Der Tarif ist überholt, der Rest gilt.

Wir nehmen die Google Gemini API im Gratis-Tarif mit dem Modell `gemini-3.5-flash-lite`. Embeddings erstellt File Search selbst (001), seit #63 kommen sie von `gemini-embedding-001`. So bleibt es bei einem Anbieter mit einem Schlüssel. Das offizielle SDK ist `@google/genai`. Es steckt nur im Adapter der Infrastruktur.

Gegen Mistral spricht vor allem, dass unklar ist, ob die API im kostenlosen Modus überhaupt nutzbar ist, und das enge Limit von 1 Anfrage pro Sekunde.

## Folgen

- **Zitate werden geprüft:** Das Modell nennt seit #63 die Nummer eines Abschnitts, Datei und Seite kennt der Server. Er übernimmt nur Zitate auf bereite Quellen dieses Notebooks (PRD, FR-8).
- **Austauschbarkeit:** Der Anbieter steckt hinter einem eigenen Interface (Port im Fachbereich `conversation`). Ein Wechsel betrifft eine Implementierung und die Umgebungsvariablen (PRD, FR-17). Tests laufen mit einer Fake-Implementierung.
- **Limits:** Die App fängt ein erschöpftes Kontingent (HTTP 429) mit einer verständlichen Meldung ab. Ein Rate Limit in der Datenbank begrenzt die Fragen (PRD, FR-16). Im Gratis-Tarif waren es 5 pro Minute und Nutzer und 12 für alle zusammen, die heutigen Werte stehen oben.
- **Antwort als Text:** Sie kommt als normaler Text mit Nummern, nicht als JSON. Zusammen mit File Search, das bis #63 lief, verlor `gemini-3.5-flash-lite` mit JSON-Schema fast alle Zitate (1 von 13, siehe 001).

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

_Überholt seit dem 22.12.2026, siehe oben._

Im Gratis-Tarif nutzt Google Eingaben und Antworten grundsätzlich zur Verbesserung seiner Produkte, auch durch menschliche Prüfer. Für den EWR, die Schweiz und das Vereinigte Königreich gelten aber die Datenregeln der bezahlten Dienste, also keine solche Nutzung ([Bedingungen, „Unpaid Services“](https://ai.google.dev/gemini-api/terms), Fassung vom 23.03.2026). Das gehört ins README, zusammen mit dem Rat, keine vertraulichen PDFs hochzuladen.

### Gratis-Tarif und Nutzer im EWR

_Überholt seit dem 22.12.2026, siehe oben. Der Plan für das Abschalten gilt weiter._

In denselben Bedingungen steht unter „Use Restrictions“, dass man Nutzern im EWR, in der Schweiz und im Vereinigten Königreich eine App nur über „Paid Services“ anbieten darf. „Paid“ ist die API erst, wenn das Projekt ein aktives Abrechnungskonto hat. Technisch wird das nicht verhindert.

**Entscheidung von Max (21.12.2026):** Es bleibt beim Gratis-Tarif. Die App ist ein Testprojekt für eine Bewerbung und wird danach abgeschaltet. Die Einschränkung ist bekannt.

Folgen:
- Nach der Bewertung werden das Deployment abgeschaltet und alle File-Search-Stores gelöscht, falls noch welche da sind (001). Sie haben kein Ablaufdatum.
- Würde die App weiterbetrieben, bräuchte sie vorher ein Abrechnungskonto. Am Code ändert das nichts. Eine Antwort mit rund 2.500 Tokens kostet mit `gemini-3.5-flash-lite` etwa 0,1 Cent (0,30 $ je Million Tokens Eingabe, 2,50 $ Ausgabe).
