# Design-Tokens

Jedes Token der App mit Wert und Verwendung. Im Code stehen sie im `@theme` in [`src/app/globals.css`](../src/app/globals.css). Warum es sie gibt und wie man sie kombiniert, erklärt das [Design-System](design-system.md).

- **Nur diese Tokens.** Die Vorgaben von Tailwind sind abgeschaltet. `bg-red-500`, `p-7` oder `shadow-md` erzeugen keine Klasse.
- **Ein Token ändern** heißt: Wert im `@theme` und in der Tabelle hier ändern. `tests/design/tokens.test.ts` schlägt fehl, wenn beide auseinanderlaufen, wenn eine genannte Utility das Token nicht nutzt oder wenn ein Kontrast nicht mehr stimmt.
- **Ansehen:** `pnpm dev` starten und `/dev/tokens` öffnen. Im Produktions-Build gibt es die Seite nicht.

## Farben

Benannt nach Aufgabe, nicht nach Farbton. Jede Farbe geht mit jedem Präfix von Tailwind (`bg-`, `text-`, `border-`, `outline-` …), die Spalte Utility nennt den üblichen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--color-canvas` | `#0c0b0a` | `bg-canvas` | Grund. Kopfzeile, Dateien und Notebooks liegen direkt darauf |
| `--color-surface` | `#161513` | `bg-surface` | Bereich: Chat, Dokument, Dialog |
| `--color-surface-raised` | `#211f1c` | `bg-surface-raised` | Was sich bedienen lässt: Kachel auf dem Grund, Eingabefeld, Standardbutton. Auch Menü, Popover, Toast |
| `--color-surface-hover` | `#2b2825` | `bg-surface-hover` | `surface-raised` unter der Maus, Blatt des Datei-Icons, gesperrter Button, Umrisse beim Laden |
| `--color-overlay` | `#0c0b0acc` | `bg-overlay` | Abdunkelung hinter Dialogen, durchscheinend |
| `--color-paper` | `#f0ece4` | `bg-paper` | Seite des geöffneten Dokuments |
| `--color-paper-ink` | `#1d1a16` | `text-paper-ink` | Schrift auf Papier |
| `--color-ink` | `#f3f0ea` | `text-ink` | Schrift, Standard |
| `--color-ink-muted` | `#a59f95` | `text-ink-muted` | Angaben zu etwas: Format, Seite, Status, Platzhalter im Feld. Auch Symbole ohne Text |
| `--color-line` | `#2b2825` | `border-line` | Schmückende Linie, Standardfarbe jedes Rahmens |
| `--color-line-strong` | `#7d766b` | `border-line-strong` | Rahmen von Feldern und Umriss des Datei-Icons, also alles, woran man etwas erkennt |
| `--color-focus` | `#f3f0ea` | `outline-focus` | Fokusrahmen, global gesetzt |
| `--color-accent` | `#86b86b` | `bg-accent` | Hauptaktion, höchstens eine pro Bereich und nur, wenn sie gerade möglich ist. Rahmen der offenen Datei und des Felds mit Fokus. Zweite Linie des Zeichens |
| `--color-accent-hover` | `#9bca82` | `bg-accent-hover` | Hauptaktion unter der Maus oder gedrückt |
| `--color-accent-soft` | `#26331f` | `bg-accent-soft` | Sprechblase mit der Frage des Nutzers. Zweite Linie des großen Zeichens, wenn es ruht |
| `--color-on-fill` | `#0f160b` | `text-on-fill` | Schrift auf `accent`, `citation`, `danger` und den Farben der Dateiformate |
| `--color-citation` | `#86b86b` | `bg-citation` | Offenes Zitat: Marke, Beleg und Stelle im Dokument |
| `--color-citation-soft` | `#26331f` | `bg-citation-soft` | Marke, wenn das Zitat nicht offen ist |
| `--color-citation-paper` | `#cfe3bd` | `bg-citation-paper` | Zitierte Stelle auf Papier, wenn das Zitat nicht offen ist |
| `--color-danger` | `#ee917e` | `text-danger` | Fehler, als Fläche der Button zum Löschen |
| `--color-danger-hover` | `#f4ac9d` | `bg-danger-hover` | Button zum Löschen unter der Maus oder gedrückt |
| `--color-file-pdf` | `#e0705c` | `fill-file-pdf` | Band auf dem Icon einer PDF-Datei |
| `--color-file-docx` | `#6f9be0` | `fill-file-docx` | Band auf dem Icon einer Word-Datei |
| `--color-file-md` | `#c3b9a8` | `fill-file-md` | Band auf dem Icon einer Markdown-Datei |
| `--color-file-txt` | `#9a958c` | `fill-file-txt` | Band auf dem Icon einer Textdatei |

### Kontraste

Berechnet nach WCAG 2.2, abgerundet. Schrift braucht 4,5 (AA), Rahmen, Punkte und Fokus brauchen 3. Der Test rechnet jedes Paar nach. Eine Kombination, die hier fehlt, ist nicht freigegeben: erst eintragen, dann benutzen.

| Vordergrund | Hintergrund | Kontrast | Mindestens |
| --- | --- | --- | --- |
| `ink` | `canvas` | 17.28 | 4.5 |
| `ink-muted` | `canvas` | 7.48 | 4.5 |
| `ink` | `surface` | 16.04 | 4.5 |
| `ink-muted` | `surface` | 6.94 | 4.5 |
| `ink` | `surface-raised` | 14.45 | 4.5 |
| `ink-muted` | `surface-raised` | 6.25 | 4.5 |
| `ink` | `surface-hover` | 12.88 | 4.5 |
| `ink-muted` | `surface-hover` | 5.57 | 4.5 |
| `ink` | `accent-soft` | 11.71 | 4.5 |
| `paper-ink` | `paper` | 14.71 | 4.5 |
| `paper-ink` | `citation-paper` | 12.69 | 4.5 |
| `paper-ink` | `citation` | 7.49 | 4.5 |
| `on-fill` | `accent` | 7.96 | 4.5 |
| `on-fill` | `accent-hover` | 9.79 | 4.5 |
| `on-fill` | `citation` | 7.96 | 4.5 |
| `on-fill` | `danger` | 7.88 | 4.5 |
| `on-fill` | `danger-hover` | 9.85 | 4.5 |
| `on-fill` | `file-pdf` | 5.82 | 4.5 |
| `on-fill` | `file-docx` | 6.52 | 4.5 |
| `on-fill` | `file-md` | 9.49 | 4.5 |
| `on-fill` | `file-txt` | 6.18 | 4.5 |
| `citation` | `citation-soft` | 5.76 | 4.5 |
| `citation` | `surface` | 7.89 | 4.5 |
| `citation` | `surface-raised` | 7.10 | 4.5 |
| `danger` | `canvas` | 8.41 | 4.5 |
| `danger` | `surface` | 7.80 | 4.5 |
| `danger` | `surface-raised` | 7.03 | 4.5 |
| `danger` | `surface-hover` | 6.27 | 4.5 |
| `accent` | `canvas` | 8.5 | 3 |
| `accent` | `surface` | 7.89 | 3 |
| `accent` | `surface-raised` | 7.10 | 3 |
| `line-strong` | `canvas` | 4.37 | 3 |
| `line-strong` | `surface` | 4.06 | 3 |
| `line-strong` | `surface-raised` | 3.66 | 3 |
| `line-strong` | `surface-hover` | 3.26 | 3 |
| `focus` | `canvas` | 17.28 | 3 |
| `focus` | `surface` | 16.04 | 3 |
| `focus` | `surface-raised` | 14.45 | 3 |

`line` und `overlay` haben bewusst kein Paar: Sie tragen keine Information. Die beiden Grüntöne auf dem Papier unterscheiden sich nur schwach. Deshalb steht am Seitenrand neben der offenen Stelle zusätzlich ihre Ziffer.

## Marker

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--background-image-marker` | `linear-gradient(var(--color-citation), var(--color-citation))` | `bg-marker` | `citation` als Bild. Nur so lässt es sich mit `animate-mark` aufziehen, dazu `bg-no-repeat box-decoration-clone` |

## Schrift

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--font-sans` | `var(--font-hanken-grotesk), system-ui, sans-serif` | `font-sans` | Hanken Grotesk, einzige Schrift der App |
| `--font-weight-normal` | `400` | `font-normal` | Fließtext, Standard |
| `--font-weight-medium` | `550` | `font-medium` | Dateinamen, Buttons, Titel des Dokuments, Ziffer der Zitatmarke |

## Schriftgrößen

Eine Utility setzt Größe, Zeilenhöhe und, wo angegeben, Laufweite und Schnitt zusammen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--text-caption` | `0.8125rem` | `text-caption` | 13 px. Format, Seite, Status, Ziffer der Zitatmarke |
| `--text-caption--line-height` | `1.4` | `text-caption` | |
| `--text-label` | `0.9375rem` | `text-label` | 15 px. Dateiname, Beleg, Button, Tab, Menü, Feldbeschriftung, Titel des Dokuments |
| `--text-label--line-height` | `1.4` | `text-label` | |
| `--text-body` | `1.0625rem` | `text-body` | 17 px. Frage, Antwort und Text in Feldern (unter 16 px zoomt iOS beim Tippen) |
| `--text-body--line-height` | `1.6` | `text-body` | |
| `--text-title` | `1.1875rem` | `text-title` | 19 px. Überschrift in der Kopfzeile, Titel eines Notebooks, eines Dialogs und einer Meldung |
| `--text-title--line-height` | `1.3` | `text-title` | |
| `--text-title--font-weight` | `600` | `text-title` | |
| `--text-display` | `2.25rem` | `text-display` | 36 px. Einmal pro Seite, auf der Landingpage, beim Login und ab `tablet` beim zuletzt benutzten Notebook |
| `--text-display--line-height` | `1.15` | `text-display` | |
| `--text-display--letter-spacing` | `-0.02em` | `text-display` | |
| `--text-display--font-weight` | `600` | `text-display` | |

## Abstände

Die Zahl ist wie bei Tailwind ein Vielfaches von 4 px. Es gibt nur diese Stufen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--spacing-0` | `0rem` | `p-0` | Abstand aufheben |
| `--spacing-mark` | `0.125rem` | `py-mark` | 2 px. Luft über und unter einer markierten Stelle |
| `--spacing-1` | `0.25rem` | `gap-1` | 4 px. Zeilen, die zusammengehören, etwa Name und Format |
| `--spacing-2` | `0.5rem` | `gap-2` | 8 px. Zwischen Bereichen, Kacheln und Belegen |
| `--spacing-3` | `0.75rem` | `gap-3` | 12 px. Symbol und Text, innen in Kachel und Beleg |
| `--spacing-4` | `1rem` | `gap-4` | 16 px. Frage und Antwort. Rand des Chats auf dem Handy |
| `--spacing-6` | `1.5rem` | `p-6` | 24 px. Unter dem Eingabefeld, innen in Meldungen |
| `--spacing-8` | `2rem` | `p-8` | 32 px. Rand des Chats ab `tablet`, innen in Dialogen |
| `--spacing-10` | `2.5rem` | `gap-10` | 40 px. Zwischen zwei Fragen |
| `--spacing-12` | `3rem` | `p-12` | 48 px. Breite des Icons auf einer Kachel, Rand der Papierseite |
| `--spacing-16` | `4rem` | `py-16` | 64 px. Icon in einem Leerzustand |
| `--spacing-24` | `6rem` | `py-24` | 96 px. Zwischen Abschnitten einer Seite |
| `--spacing-icon` | `1.25rem` | `size-icon` | 20 px. Symbole |
| `--spacing-target` | `2.75rem` | `min-h-target` | 44 px. Mindesthöhe und Mindestbreite jedes Bedienelements |

## Breiten

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--container-rail` | `20rem` | `w-rail` | 320 px. Dateien ab `desktop`. Zwei Kacheln passen nebeneinander |
| `--container-popover` | `20rem` | `max-w-popover` | 320 px. Popover, Menü, Toast. Passt mit Rand auf 375 px |
| `--container-dialog` | `28rem` | `max-w-dialog` | 448 px. Dialog, Login auf dem Handy |
| `--container-reading` | `40rem` | `max-w-reading` | 640 px. Lesespalte im Chat und Seite des Dokuments |

## Radien

Je größer die Fläche, desto größer der Radius.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--radius-paper` | `0.25rem` | `rounded-paper` | 4 px. Seite des Dokuments |
| `--radius-mark` | `0.375rem` | `rounded-mark` | 6 px. Zitatmarke, Eintrag im Menü |
| `--radius-control` | `0.75rem` | `rounded-control` | 12 px. Button, Kachel, Beleg, Feld, Menü |
| `--radius-panel` | `1rem` | `rounded-panel` | 16 px. Bereich, Dialog, Sprechblase, Eingabefeld im Chat |

## Schatten

Bereiche und Kacheln haben keinen Schatten. Höhe zeigt sich dort nur durch Helligkeit.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--shadow-popup` | `0 16px 40px #000000b3` | `shadow-popup` | Was über der Seite schwebt: Menü, Popover, Toast, Dialog |

## Bewegung

Was sich wann bewegt, steht im [Design-System](design-system.md#bewegung). Bei `prefers-reduced-motion: reduce` setzt `globals.css` alle Dauern auf 0 und jede Animation auf `none`. Nur `animate-leave` bleibt, es blendet aus und bewegt nichts.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--transition-duration-quick` | `120ms` | `duration-quick` | Farbe unter Maus und Fokus |
| `--transition-duration-move` | `240ms` | `duration-move` | Etwas öffnet, schließt oder verschiebt sich |
| `--transition-duration-flow` | `480ms` | `duration-flow` | Das Zeichen wechselt Farbe, Zustand oder Platz |
| `--ease-enter` | `cubic-bezier(0.2, 0, 0, 1)` | `ease-enter` | Erscheinen und Wechseln: sofort da, ohne Nachfedern |
| `--ease-exit` | `cubic-bezier(0.6, 0, 1, 0.6)` | `ease-exit` | Verschwinden |
| `--ease-flow` | `cubic-bezier(0.6, 0, 0.25, 1)` | `ease-flow` | Alles am Zeichen: läuft weich an und lange aus |
| `--default-transition-duration` | `var(--transition-duration-quick)` | `transition-colors` | Gilt, wenn keine Dauer angegeben ist |
| `--default-transition-timing-function` | `var(--ease-enter)` | `transition-colors` | Gilt, wenn kein Verlauf angegeben ist |
| `--animate-mark` | `mark 480ms var(--ease-enter) both` | `animate-mark` | Das Grün zieht sich über die Stelle, einmal nach dem Sprung vom Zitat |
| `--animate-busy` | `busy 1.4s ease-in-out infinite` | `animate-busy` | Eine Datei wird verarbeitet: Ihr Icon atmet. Nie an Schrift |
| `--animate-arrive` | `arrive 1200ms cubic-bezier(0.33, 0.1, 0.08, 1) both` | `animate-arrive` | Auftakt: Die Linien laufen von den Rändern ins Zeichen |
| `--animate-land` | `land 560ms var(--ease-flow) both` | `animate-land` | Auftakt: Das Zeichen fliegt an seinen Platz auf der Seite |
| `--animate-part` | `part 720ms var(--ease-exit) both` | `animate-part` | Abmelden: Die Linien laufen aus dem Zeichen hinaus |
| `--animate-draw` | `draw 960ms var(--ease-enter) both` | `animate-draw` | Das Zeichen zeichnet sich an Ort und Stelle |
| `--animate-seek` | `seek 3.6s var(--ease-flow) infinite, seek-length 1.8s var(--ease-flow) infinite` | `animate-seek` | Warten: Die Linien laufen auf die andere Seite und zurück |
| `--animate-appear` | `appear 480ms var(--ease-enter) both` | `animate-appear` | Inhalt kommt dazu: blendet ein und steigt 8 px |
| `--animate-cover` | `cover 240ms var(--ease-enter) both` | `animate-cover` | Abmelden: Der Vorhang nimmt den Inhalt aus dem Bild |
| `--animate-leave` | `leave 480ms var(--ease-flow) both` | `animate-leave` | Auftakt: Der Grund gibt die Seite frei |
| `--animate-skeleton` | `skeleton 2.4s ease-in-out infinite` | `animate-skeleton` | Umrisse eines Bereichs, der lädt |

## Breakpoints

Klassen ohne Präfix gelten ab 375 px.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--breakpoint-tablet` | `48rem` | `tablet:flex` | Ab 768 px. Zwei Bereiche nebeneinander statt Tabs |
| `--breakpoint-desktop` | `75rem` | `desktop:flex` | Ab 1200 px. Dateien, Chat und Dokument nebeneinander |

## Ebenen

`z-10` und andere Zahlen kann Tailwind nicht abschalten. Benutzt werden trotzdem nur diese Namen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--z-index-sticky` | `10` | `z-sticky` | Tabs und Eingabefeld beim Scrollen |
| `--z-index-dialog` | `20` | `z-dialog` | Dialog und seine Abdunkelung |
| `--z-index-popup` | `30` | `z-popup` | Menü, Popover, Tooltip, auch innerhalb eines Dialogs |
| `--z-index-toast` | `40` | `z-toast` | Toast, immer sichtbar, und die Tooltips darin |
| `--z-index-intro` | `50` | `z-intro` | Auftakt und Abmelden, über allem |
