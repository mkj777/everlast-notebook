# Design-System

Regeln für jede Oberfläche der App. Die Werte dazu stehen in den [Design-Tokens](design-tokens.md). Beides zusammen zeigt die Musterseite: `pnpm dev` starten, `/dev/tokens` öffnen.

## Idee

Wer mit Papier arbeitet, streicht die Stelle an, auf die es ankommt. Genau das tut die App: Sie antwortet und zeigt, wo es steht. Deshalb ist der **Markerstrich** das eine auffällige Element. Alles andere ist ruhig, in kühlem Petrol und Weiß.

## Grundsätze

1. **Gelb gehört dem Beleg.** Nur Zitatmarken und zitierte Stellen tragen den Marker. Kein gelber Button, kein gelber Hinweis. Wer Gelb sieht, sieht einen Nachweis.
2. **Zwei Stimmen, zwei Schriften.** Die App spricht in Atkinson Hyperlegible Next, die Quelle in Literata. So ist ohne Erklärung klar, was wörtlich im PDF steht und was die KI formuliert hat.
3. **Papier liegt auf dem Pult.** Was man liest oder ausfüllt, steht auf Weiß (`surface`). Verwaltung wie Kopfzeile und Quellenliste liegt auf dem Pult (`canvas`). Schatten hat nur, was lose liegt: eine PDF-Seite, ein Popup, ein Dialog.
4. **Jede Lücke wird benannt.** Leer, lädt, Fehler und keine Treffer sind gestaltet und sagen, wie es weitergeht.

## Layout

Drei Bereiche: Quellen, Chat, Viewer. Text steht linksbündig, nur die eigene Frage im Chat steht rechts.

| Breite | Aufteilung |
| --- | --- |
| ab 375 px | Ein Bereich zur Zeit, Tabs „Quellen“, „Chat“, „Viewer“ unter der Kopfzeile. Ein Zitat öffnet den Viewer mit „Zurück zum Chat“ |
| `tablet`, ab 768 px | Quellen (`rail`) und Chat. Öffnet sich der Viewer, nimmt er neben dem Chat den Platz der Quellen ein, Schließen bringt sie zurück |
| `desktop`, ab 1200 px | Quellen, Chat und Viewer. Ohne Viewer bekommt der Chat den Platz, sein Text bleibt in der Lesespalte (`reading`) |

```text
375 px              768 px, Viewer zu       1200 px, Viewer offen
┌───────────────┐   ┌───────┬───────────┐   ┌───────┬───────────┬───────────┐
│ Titel         │   │Quellen│ Chat      │   │Quellen│ Chat      │ Viewer    │
│ Quellen│Chat│…│   │       │           │   │       │           │ ┌───────┐ │
├───────────────┤   │       │           │   │       │           │ │ Seite │ │
│ Chat          │   │       │           │   │       │           │ └───────┘ │
│ [Frage      ] │   │       │ [Frage  ] │   │       │ [Frage  ] │           │
└───────────────┘   └───────┴───────────┘   └───────┴───────────┴───────────┘
```

- Zuerst für 375 px gestalten, dann mit `tablet:` und `desktop:` erweitern.
- Jeder Bereich scrollt für sich. Das Eingabefeld bleibt unten im Chat stehen. Höhen rechnen mit `dvh`, das gleicht die Leisten des Browsers aus. Die Bildschirmtastatur verkleinert `dvh` nicht, deshalb wird das Eingabefeld mit offener Tastatur eigens geprüft.
- Kein waagerechtes Scrollen. Rasterspalten sind `minmax(0, 1fr)` (`grid-cols-1`), Dateinamen brechen mit `wrap-anywhere` um.

## Typografie

| Rolle | Klasse |
| --- | --- |
| Login, leere Startseite | `text-display` |
| Titel einer Seite | `text-heading` |
| Titel von Bereich, Dialog, Leerzustand | `text-title` |
| Frage, Antwort, Eingabe | `text-body`, ist Standard |
| Button, Tab, Menü, Feldbeschriftung, Listeneintrag | `text-label` |
| Datum, Seitenzahl, Zähler | `text-caption` |
| Wörtlicher Auszug | `font-source text-quote` |

- **Atkinson Hyperlegible Next** stammt vom Braille Institute und trennt ähnliche Zeichen deutlich, etwa I, l und 1. Das hilft bei Dateinamen, Paragrafen und Zahlen. Die Null hat deshalb einen Schrägstrich.
- **Literata** wurde für lange Texte am Bildschirm gezeichnet.
- Beide stehen unter der Open Font License und liegen unter `src/app/fonts/`. Enthalten ist der Zeichensatz Latin mit Umlauten. Andere Zeichen in Auszügen zeigt die Systemschrift.
- Überschriften in normaler Groß- und Kleinschreibung. Keine Versalien, keine kleinen Zeilen über Überschriften.
- Texte duzen, nennen die Handlung („PDF hochladen“, nicht „Absenden“) und behalten den Namen bis zur Bestätigung („PDF hochgeladen“).

## Farben mit Bedeutung

| Bedeutung | Farben | Dazu immer |
| --- | --- | --- |
| Zitat | `citation` auf `marker` | Ziffer der Marke, bei der Stelle im PDF eine Unterstreichung |
| Offenes Zitat | `citation` auf `marker-active` | Marke mit `aria-current`, Stelle mit dickerer Unterstreichung |
| Keine passende Stelle | `no-match`, `no-match-soft` | gestrichelter Rahmen und Text. Es ist kein Fehler und deshalb nicht rot |
| Fehler | `danger`, `danger-soft` | Text mit Ursache und nächstem Schritt |
| Quelle lädt hoch oder wird verarbeitet | `busy`, `busy-soft` | „Wird hochgeladen“ oder „Wird verarbeitet“, pulsierender Punkt |
| Quelle bereit | `success`, `success-soft` | „Bereit“ und Seitenzahl |
| Quelle fehlgeschlagen | `danger`, `danger-soft` | Grund und Vorschlag am Eintrag |

Farbe trägt nie allein die Bedeutung. Die Hauptaktion ist `accent`, höchstens eine pro Bereich. Alle anderen Buttons haben nur einen Rahmen in `line-strong`.

### Der Marker

- **Zitatmarke in der Antwort:** `bg-marker px-2 py-1 text-label font-semibold text-citation tabular-nums`. Sie bleibt `inline`, sonst rutscht sie ohne das Wort davor in die nächste Zeile.
- **Stelle im Dokument:** `bg-marker bg-no-repeat box-decoration-clone px-1 underline decoration-citation`. Über dem Textlayer von pdf.js kommt `mix-blend-multiply` dazu, damit die Schrift darunter schwarz bleibt.
- **Sprung zum Zitat:** Die Stelle wechselt auf `bg-marker-active` und wird mit `animate-mark` einmal von links nach rechts angestrichen. Das ist die einzige Bewegung, die Aufmerksamkeit sucht.

## Abstände

- Zusammengehöriges 8 px, innerhalb eines Blocks 16 px, zwischen Nachrichten 32 px, zwischen Abschnitten 48 px. Der Abstand nach außen ist immer größer als der innen.
- Der Rand der Seite ist 16 px, ab `tablet` 24 px.
- Abstände zwischen Geschwistern kommen aus `gap` am Elternelement, nicht aus `margin`.

## Zustände

| Zustand | Aussehen | Beispiel |
| --- | --- | --- |
| Leer | Titel, ein Satz, die passende Hauptaktion. Keine Illustration | „Noch keine Quellen“, „Lade ein PDF hoch, dann kannst du Fragen dazu stellen.“ |
| Lädt | Text in `busy`, was gerade passiert, dazu Platzhalter in `line` mit `animate-busy` in der Form des Inhalts. `role="status"` | „Sucht in 3 Quellen“ |
| Fehler | Fläche `danger-soft`, was los ist und was hilft, bei Vorübergehendem „Erneut versuchen“. Steht dort, wo der Fehler auftrat. `role="alert"` | „Das KI-Kontingent ist gerade aufgebraucht, versuch es in einer Minute erneut.“ |
| Keine Treffer | Fläche `no-match-soft`, gestrichelter Rahmen, kein Marker | „In deinen Quellen habe ich dazu nichts gefunden“ |

Ein gesperrtes Element sagt, warum. Beispiel: Ohne bereite Quelle steht am Eingabefeld „Lade zuerst ein PDF hoch“.

## Barrierefreiheit

- **Kontrast:** Es gelten nur die Paare aus der [Kontrasttabelle](design-tokens.md#kontraste). Schrift erreicht mindestens 4,5 : 1, Rahmen und Fokus mindestens 3 : 1. Ein Test rechnet nach. Schrift wird nie über `opacity` abgeschwächt.
- **Fokus:** `globals.css` setzt für alles einen Rahmen von 2 px mit 2 px Abstand. Komponenten entfernen ihn nicht.
- **Größe:** Jedes Bedienelement misst mindestens 44 × 44 px (`min-h-target min-w-target`). Einzige Ausnahme sind Zitatmarken im Fließtext mit mindestens 24 × 24 px, sonst lägen ihre Flächen über den Nachbarzeilen. Dafür steht unter jeder Antwort die Liste ihrer Belege mit Einträgen von 44 px Höhe und demselben Ziel.
- **Tastatur:** Verhalten kommt von Base UI. Was die Maus beim Überfahren zeigt, zeigt auch der Fokus, und was sie anklickt, löst auch Enter aus.
- **Erzwungene Farben** (Windows-Kontrastdesigns): Flächenfarben fallen weg. Gefüllte Buttons haben deshalb einen durchsichtigen Rahmen (`border border-transparent`), der dann sichtbar wird.
- **Bewegung:** `prefers-reduced-motion` wirkt über die Tokens und braucht in Komponenten keinen eigenen Code.

## Kein Dark Mode

Die App ist nur hell.

- Der wichtigste Inhalt sind PDF-Seiten, und die sind weiß. In einer dunklen Oberfläche blendet die Seite. Sie umzufärben verfälscht Bilder und Diagramme, und die App soll die Quelle zeigen, wie sie ist.
- Der Marker lebt von weißem Papier. Dunkel wäre er ein anderes Zeichen.
- Jede Komponente und jedes Kontrastpaar müsste doppelt geprüft werden, ohne dass eine Pflichtfunktion davon besser wird.

Nachrüsten bleibt möglich, weil Komponenten nur Bedeutungen kennen und keine Farbtöne. Es reicht, die Variablen `--color-*` und `color-scheme` in einer Media Query zu überschreiben. Zwei Dinge kämen dazu: eigene Schatten, denn Tailwind setzt deren Werte fest ein, und ein zweiter Satz Kontrastpaare im Test.

## Basis-Komponenten

Umfang für [#16](https://github.com/mkj777/everlast-notebook/issues/16), in `src/components`. Base UI liefert Verhalten und ARIA, wir die Gestaltung.

| Komponente | Grundlage in Base UI | Varianten und Zustände |
| --- | --- | --- |
| Button | `Button` | Hauptaktion (`accent`), Standard (Rahmen), Löschen (`danger`), nur Symbol. Lädt: Breite und Name bleiben, dazu ein Punkt mit `animate-busy` |
| Textfeld, Textarea | `Field`, `Input` | Label darüber, Hilfetext, Fehlermeldung darunter in `danger`. Rahmen `line-strong`, bei Fehler `danger` |
| Dialog | `Dialog` | Breite `dialog`, `rounded-panel shadow-dialog z-dialog`, Hintergrund `overlay` |
| Bestätigungsdialog | `AlertDialog` | Nennt, was verloren geht. Fokus zuerst auf „Abbrechen“ |
| Menü | `Menu` | `rounded-panel shadow-popup z-popup`, Einträge 44 px hoch, Löschen in `danger` und zuletzt |
| Tabs | `Tabs` | Gewählt: Schrift und Unterstrich in `accent`. Auf dem Handy so breit wie der Bildschirm |
| Popover, Tooltip | `Popover`, `Tooltip` | Popover für Zitatmarken: Quellname, Seite, Auszug in `font-source`. Öffnet bei Maus, Fokus und Antippen. Tooltip nur für Symbole ohne Text |
| Toast | `Toast` | Bestätigung nach einer Aktion, `z-toast`. Fehler stehen am Ort des Geschehens, nicht im Toast |
| Leerzustand | eigenes Markup | Titel, Satz, eine Aktion |
| Statusanzeige einer Quelle | eigenes Markup | wird hochgeladen, wird verarbeitet, bereit, fehlgeschlagen: Punkt und Text |

Zitatmarke, Belegliste und Hervorhebung im Viewer gehören zu den Feature-Issues und bauen auf diesen Komponenten auf.
