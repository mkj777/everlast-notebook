# Design-Tokens

Jedes Token der App mit Wert und Verwendung. Im Code stehen sie im `@theme` in [`src/app/globals.css`](../src/app/globals.css). Warum es sie gibt und wie man sie kombiniert, erklärt das [Design-System](design-system.md).

- **Nur diese Tokens.** Die Vorgaben von Tailwind sind abgeschaltet. `bg-red-500`, `p-7` oder `shadow-md` erzeugen keine Klasse.
- **Ein Token ändern** heißt: Wert im `@theme` und in der Tabelle hier ändern. `tests/design/tokens.test.ts` schlägt fehl, wenn beide auseinanderlaufen, wenn eine genannte Utility das Token nicht nutzt oder wenn ein Kontrast nicht mehr stimmt.
- **Ansehen:** `pnpm dev` starten und `/dev/tokens` öffnen. Im Produktions-Build gibt es die Seite nicht.

## Farben

Benannt nach Aufgabe oder Material, nicht nach Farbton. Jede Farbe geht mit jedem Präfix von Tailwind (`bg-`, `text-`, `border-`, `outline-` …), die Spalte Utility nennt den üblichen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--color-canvas` | `#0b0908` | `bg-canvas` | Grundton: Ablage, Tabs, alles, was der Orientierung dient |
| `--color-surface` | `#161210` | `bg-surface` | Eine Stufe heller, für den Inhalt: Chat, Dialog, Login |
| `--color-surface-hover` | `#1f1a16` | `bg-surface-hover` | Menüpunkt unter Maus oder Fokus |
| `--color-surface-raised` | `#241e1a` | `bg-surface-raised` | Was vor einem Bereich liegt: Vorderkante der Ablage, Menü, Tooltip, Toast |
| `--color-overlay` | `#0b0908cc` | `bg-overlay` | Abdunkelung hinter Dialogen, durchscheinend |
| `--color-wood` | `#462b1a` | `bg-wood` | Holz unter dem geöffneten Dokument, bis `bg-grain` geladen ist. Hellster Ton der Maserung, damit der Kontrast auch an der ungünstigsten Stelle stimmt |
| `--color-paper` | `#e9e5dc` | `bg-paper` | Seite des Dokuments, wörtlicher Auszug, offene Datei in der Ablage |
| `--color-paper-shade` | `#a39b8d` | `bg-paper-shade` | Blatt in der Ablage, solange die Datei nicht offen ist |
| `--color-paper-ink` | `#1b1713` | `text-paper-ink` | Schrift auf Papier |
| `--color-ink` | `#ece6db` | `text-ink` | Schrift, Standard. Rahmen eines Felds mit Fokus |
| `--color-ink-muted` | `#a89e90` | `text-ink-muted` | Was gerade nicht offen ist, Platzhalter im Feld |
| `--color-line` | `#2e2822` | `border-line` | Trennlinie in Menüs, Spur des Ladebalkens. Rein schmückend, Standardfarbe jedes Rahmens |
| `--color-line-strong` | `#857a6c` | `border-line-strong` | Rahmen von Feldern und Buttons, also alles, woran man ein Bedienelement erkennt |
| `--color-focus` | `#ece6db` | `outline-focus` | Fokusrahmen, global gesetzt |
| `--color-accent` | `#82b054` | `bg-accent` | Hauptaktion, höchstens eine pro Bereich und nur, wenn sie gerade möglich ist |
| `--color-accent-hover` | `#9cc76f` | `bg-accent-hover` | Hauptaktion unter der Maus oder gedrückt |
| `--color-on-fill` | `#11150b` | `text-on-fill` | Schrift auf `accent`, `citation` und `danger` |
| `--color-citation` | `#82b054` | `bg-citation` | Offenes Zitat: Marke im Chat, Reiter und Stelle im Dokument. Reiter an zitierten Dateien in der Ablage |
| `--color-citation-soft` | `#26351a` | `bg-citation-soft` | Marke im Chat, wenn das Zitat nicht offen ist |
| `--color-citation-paper` | `#c6dcae` | `bg-citation-paper` | Zitierte Stelle auf Papier, wenn das Zitat nicht offen ist |
| `--color-no-match` | `#b8aa95` | `text-no-match` | „Keine passende Stelle“: Schrift und Rahmen der leeren Marke |
| `--color-busy` | `#c89b6a` | `border-busy` | Laufender Balken, wenn etwas lädt |
| `--color-danger` | `#e8866f` | `text-danger` | Fehler, als Fläche der Button zum Löschen |
| `--color-danger-hover` | `#f3a48f` | `bg-danger-hover` | Button zum Löschen unter der Maus oder gedrückt |

### Kontraste

Berechnet nach WCAG 2.2, abgerundet. Schrift braucht 4,5 (AA), Rahmen, Balken und Fokus brauchen 3. Der Test rechnet jedes Paar nach. Eine Kombination, die hier fehlt, ist nicht freigegeben: erst eintragen, dann benutzen.

| Vordergrund | Hintergrund | Kontrast | Mindestens |
| --- | --- | --- | --- |
| `ink` | `canvas` | 15.99 | 4.5 |
| `ink` | `surface` | 14.98 | 4.5 |
| `ink` | `surface-hover` | 13.88 | 4.5 |
| `ink` | `surface-raised` | 13.25 | 4.5 |
| `ink` | `wood` | 10.43 | 4.5 |
| `ink-muted` | `wood` | 4.90 | 4.5 |
| `ink-muted` | `canvas` | 7.53 | 4.5 |
| `ink-muted` | `surface` | 7.05 | 4.5 |
| `ink-muted` | `surface-hover` | 6.53 | 4.5 |
| `ink-muted` | `surface-raised` | 6.23 | 4.5 |
| `paper-ink` | `paper` | 14.17 | 4.5 |
| `paper-ink` | `paper-shade` | 6.47 | 4.5 |
| `paper-ink` | `citation-paper` | 12.09 | 4.5 |
| `paper-ink` | `citation` | 7.03 | 4.5 |
| `on-fill` | `accent` | 7.29 | 4.5 |
| `on-fill` | `accent-hover` | 9.51 | 4.5 |
| `on-fill` | `citation` | 7.29 | 4.5 |
| `on-fill` | `danger` | 7.10 | 4.5 |
| `on-fill` | `danger-hover` | 9.25 | 4.5 |
| `citation` | `citation-soft` | 5.15 | 4.5 |
| `no-match` | `surface` | 8.17 | 4.5 |
| `danger` | `surface` | 7.15 | 4.5 |
| `danger` | `canvas` | 7.63 | 4.5 |
| `danger` | `surface-raised` | 6.32 | 4.5 |
| `busy` | `canvas` | 7.90 | 3 |
| `busy` | `surface` | 7.40 | 3 |
| `busy` | `surface-raised` | 6.54 | 3 |
| `line-strong` | `surface` | 4.43 | 3 |
| `line-strong` | `surface-raised` | 3.91 | 3 |
| `focus` | `canvas` | 15.99 | 3 |
| `focus` | `surface` | 14.98 | 3 |
| `focus` | `surface-raised` | 13.25 | 3 |
| `focus` | `wood` | 10.43 | 3 |

`line` und `overlay` haben bewusst kein Paar: Sie tragen keine Information. Das Grün einer Stelle hebt sich vom Papier nur schwach ab. Deshalb hängt an der offenen Stelle zusätzlich ein Reiter mit der Ziffer der Marke.

## Material und Marker

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--background-image-grain` | `url("/textures/walnut.webp")` | `bg-grain` | Nussbaum unter dem geöffneten Dokument, sonst nirgends, mit `bg-wood bg-cover bg-center`. Rechnerisch erzeugt, kein Foto und kein fremdes Material |
| `--background-image-marker` | `linear-gradient(var(--color-citation), var(--color-citation))` | `bg-marker` | `citation` als Bild. Nur so lässt es sich mit `animate-mark` aufziehen, dazu `bg-no-repeat box-decoration-clone` |

## Schrift

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--font-sans` | `var(--font-archivo), system-ui, sans-serif` | `font-sans` | Archivo, einzige Schrift der App. `globals.css` stellt sie auf 108 % Breite |
| `--font-weight-light` | `300` | `font-light` | Große Schrift, in `title` und `display` schon enthalten |
| `--font-weight-normal` | `360` | `font-normal` | Alles andere |
| `--font-weight-medium` | `500` | `font-medium` | Schrift auf grüner Fläche, Ziffer der Zitatmarke |

## Schriftgrößen

Eine Utility setzt Größe, Zeilenhöhe, Laufweite und Schnitt zusammen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--text-caption` | `0.8125rem` | `text-caption` | 13 px. Ziffer der Zitatmarke, Name, Format und Fehlergrund einer Datei in der Ablage |
| `--text-caption--line-height` | `1.4` | `text-caption` | |
| `--text-label` | `0.9375rem` | `text-label` | 15 px. Titel des Notebooks und des Dokuments, Buttons, Tabs, Menüs, Feldbeschriftung |
| `--text-label--line-height` | `1.4` | `text-label` | |
| `--text-body` | `1.0625rem` | `text-body` | 17 px. Antworten und Text in Feldern (unter 16 px zoomt iOS beim Tippen) |
| `--text-body--line-height` | `1.7` | `text-body` | |
| `--text-title` | `1.75rem` | `text-title` | 28 px. Frage im Chat, Titel eines Dialogs |
| `--text-title--line-height` | `1.25` | `text-title` | |
| `--text-title--letter-spacing` | `-0.02em` | `text-title` | |
| `--text-title--font-weight` | `300` | `text-title` | |
| `--text-display` | `3.25rem` | `text-display` | 52 px, rund dreimal `body`. Einmal pro Seite: Login, Liste der Notebooks, Leerzustand |
| `--text-display--line-height` | `1.05` | `text-display` | |
| `--text-display--letter-spacing` | `-0.03em` | `text-display` | |
| `--text-display--font-weight` | `300` | `text-display` | |

## Abstände

Die Zahl ist wie bei Tailwind ein Vielfaches von 4 px. Es gibt nur diese Stufen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--spacing-0` | `0rem` | `p-0` | Abstand aufheben |
| `--spacing-joint` | `0.125rem` | `gap-joint` | 2 px. Höhe des Ladebalkens, Luft über und unter einer markierten Stelle |
| `--spacing-1` | `0.25rem` | `gap-1` | 4 px. Name und Wert, die zusammengehören |
| `--spacing-2` | `0.5rem` | `gap-2` | 8 px. Innen in der Zitatmarke, Name und Ladebalken |
| `--spacing-3` | `0.75rem` | `gap-3` | 12 px. Symbol und Text, innen in Fach und Blatt der Ablage |
| `--spacing-4` | `1rem` | `gap-4` | 16 px. Frage und Antwort, Feld und Button |
| `--spacing-6` | `1.5rem` | `p-6` | 24 px. Rand jedes Bereichs auf dem Handy, innen in Buttons |
| `--spacing-8` | `2rem` | `p-8` | 32 px. Rand unten, zwischen Kopfzeile und Inhalt, innen in Dialogen |
| `--spacing-12` | `3rem` | `p-12` | 48 px. Rand von Chat und Dokument ab `tablet` |
| `--spacing-16` | `4rem` | `gap-16` | 64 px. Zwischen zwei Fragen |
| `--spacing-24` | `6rem` | `py-24` | 96 px. Zwischen Abschnitten einer Seite |
| `--spacing-icon` | `1.25rem` | `size-icon` | 20 px. Symbole |
| `--spacing-target` | `2.75rem` | `min-h-target` | 44 px. Mindesthöhe und Mindestbreite jedes Bedienelements |

## Breiten

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--container-rail` | `19rem` | `w-rail` | 304 px. Ablage ab `desktop` |
| `--container-popover` | `20rem` | `max-w-popover` | 320 px. Popover mit Auszug, Menü, Toast. Passt mit Rand auf 375 px |
| `--container-dialog` | `28rem` | `max-w-dialog` | 448 px. Dialog, Login |
| `--container-reading` | `36rem` | `max-w-reading` | 576 px. Lesespalte im Chat und Seite des Dokuments, rund 65 Zeichen pro Zeile |

## Radien

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--radius-edge` | `0.125rem` | `rounded-edge` | 2 px, wie eine entgratete Kante. Buttons, Zitatmarken, Popups, Dialoge. Bereiche und Papier sind eckig |

## Schatten

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--shadow-page` | `0 2px 3px #00000080, 0 28px 56px -12px #000000d9` | `shadow-page` | Seite auf dem Holz |
| `--shadow-popup` | `0 24px 48px -8px #000000e6` | `shadow-popup` | Menü, Popover, Toast, Dialog |

## Bewegung

Bei `prefers-reduced-motion: reduce` setzt `globals.css` alle Dauern auf 0 und beide Animationen auf `none`.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--transition-duration-quick` | `120ms` | `duration-quick` | Farbe unter Maus und Fokus |
| `--transition-duration-move` | `280ms` | `duration-move` | Etwas öffnet, schließt oder verschiebt sich |
| `--ease-enter` | `cubic-bezier(0.2, 0, 0, 1)` | `ease-enter` | Erscheinen und Wechseln: sofort da, ohne Nachfedern |
| `--ease-exit` | `cubic-bezier(0.6, 0, 1, 0.6)` | `ease-exit` | Verschwinden |
| `--default-transition-duration` | `var(--transition-duration-quick)` | `transition-colors` | Gilt, wenn keine Dauer angegeben ist |
| `--default-transition-timing-function` | `var(--ease-enter)` | `transition-colors` | Gilt, wenn kein Verlauf angegeben ist |
| `--animate-mark` | `mark 480ms var(--ease-enter) both` | `animate-mark` | Das Grün zieht sich über die Stelle, einmal nach dem Sprung vom Zitat |
| `--animate-busy` | `busy 1.6s var(--ease-enter) infinite` | `animate-busy` | Etwas lädt: Ein Balken von einem Drittel Breite läuft in seiner Spur |

## Breakpoints

Klassen ohne Präfix gelten ab 375 px.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--breakpoint-tablet` | `48rem` | `tablet:flex` | Ab 768 px. Zwei Bereiche nebeneinander statt Tabs |
| `--breakpoint-desktop` | `75rem` | `desktop:flex` | Ab 1200 px. Ablage, Chat und Dokument nebeneinander |

## Ebenen

`z-10` und andere Zahlen kann Tailwind nicht abschalten. Benutzt werden trotzdem nur diese Namen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--z-index-sticky` | `10` | `z-sticky` | Tabs und Eingabefeld beim Scrollen |
| `--z-index-dialog` | `20` | `z-dialog` | Dialog und seine Abdunkelung |
| `--z-index-popup` | `30` | `z-popup` | Menü, Popover, Tooltip, auch innerhalb eines Dialogs |
| `--z-index-toast` | `40` | `z-toast` | Toast, immer sichtbar |
