# Design-Tokens

Jedes Token der App mit Wert und Verwendung. Im Code stehen sie im `@theme` in [`src/app/globals.css`](../src/app/globals.css). Warum es sie gibt und wie man sie kombiniert, erklärt das [Design-System](design-system.md).

- **Nur diese Tokens.** Die Vorgaben von Tailwind sind abgeschaltet. `bg-red-500`, `p-7` oder `shadow-md` erzeugen keine Klasse.
- **Ein Token ändern** heißt: Wert im `@theme` und in der Tabelle hier ändern. `tests/design/tokens.test.ts` schlägt fehl, wenn beide auseinanderlaufen, wenn eine genannte Utility das Token nicht nutzt oder wenn ein Kontrast nicht mehr stimmt.
- **Ansehen:** `pnpm dev` starten und `/dev/tokens` öffnen. Im Produktions-Build gibt es die Seite nicht.

## Farben

Benannt nach Aufgabe, nicht nach Farbton. Jede Farbe geht mit jedem Präfix von Tailwind (`bg-`, `text-`, `border-`, `outline-` …), die Spalte Utility nennt den üblichen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--color-canvas` | `#dbe5e5` | `bg-canvas` | Pult: Hintergrund der App, Kopfzeile, Quellenliste |
| `--color-surface` | `#ffffff` | `bg-surface` | Papier: alles, was man liest oder ausfüllt, also Chat, Felder, Dialoge, Popups |
| `--color-surface-hover` | `#ebf1f1` | `bg-surface-hover` | Zeile oder Menüpunkt auf `surface` unter Maus oder Fokus |
| `--color-surface-sunken` | `#b4c6c8` | `bg-surface-sunken` | Fläche hinter den PDF-Seiten im Viewer |
| `--color-overlay` | `#0c2a3280` | `bg-overlay` | Abdunkelung hinter Dialogen, halb durchsichtig |
| `--color-ink` | `#0c2a32` | `text-ink` | Schrift, Standard |
| `--color-ink-muted` | `#38525a` | `text-ink-muted` | Nebenangaben: Datum, Seitenzahl, Hilfetext, Platzhalter im Feld |
| `--color-on-fill` | `#ffffff` | `text-on-fill` | Schrift auf gefüllten Flächen in `accent` oder `danger` |
| `--color-line` | `#bccccd` | `border-line` | Trennlinie zwischen Bereichen und Platzhalter beim Laden, rein schmückend. Standardfarbe jedes Rahmens |
| `--color-line-strong` | `#64808a` | `border-line-strong` | Rahmen von Feldern und Buttons, also alles, woran man ein Bedienelement erkennt |
| `--color-accent` | `#0b5463` | `bg-accent` | Hauptaktion, Links, gewählter Tab |
| `--color-accent-hover` | `#073b47` | `bg-accent-hover` | Hauptaktion unter der Maus oder gedrückt |
| `--color-accent-soft` | `#c5dcdf` | `bg-accent-soft` | Gewählte Zeile, eigene Frage im Chat |
| `--color-focus` | `#0b5463` | `outline-focus` | Fokusrahmen, global gesetzt |
| `--color-citation` | `#4b4300` | `text-citation` | Ziffer der Zitatmarke, Unterstreichung der Stelle, Fundstelle („Seite 6“) |
| `--color-citation-mark` | `#f6ef45` | `bg-citation-mark` | Marker. Nur für Belege, nie als Schmuck |
| `--color-citation-mark-active` | `#ffc21f` | `bg-citation-mark-active` | Marker des Zitats, das gerade im Viewer offen ist |
| `--color-no-match` | `#55524f` | `text-no-match` | „Keine passende Stelle“: Schrift und gestrichelter Rahmen |
| `--color-no-match-soft` | `#eeecea` | `bg-no-match-soft` | „Keine passende Stelle“: Fläche |
| `--color-busy` | `#2c55a0` | `text-busy` | Quelle lädt hoch oder wird verarbeitet |
| `--color-busy-soft` | `#e0e8f7` | `bg-busy-soft` | Fläche dazu |
| `--color-success` | `#1c6440` | `text-success` | Quelle ist bereit, Aktion gelungen |
| `--color-success-soft` | `#dbeee1` | `bg-success-soft` | Fläche dazu |
| `--color-danger` | `#a3211b` | `text-danger` | Fehler, fehlgeschlagene Quelle, als Fläche der Button zum Löschen |
| `--color-danger-hover` | `#7d1510` | `bg-danger-hover` | Button zum Löschen unter der Maus oder gedrückt |
| `--color-danger-soft` | `#fbe5e1` | `bg-danger-soft` | Fläche einer Fehlermeldung |

### Kontraste

Berechnet nach WCAG 2.2, abgerundet. Schrift braucht 4,5 (AA), Rahmen und Fokus brauchen 3. Der Test rechnet jedes Paar nach. Eine Kombination, die hier fehlt, ist nicht freigegeben: erst eintragen, dann benutzen.

| Vordergrund | Hintergrund | Kontrast | Mindestens |
| --- | --- | --- | --- |
| `ink` | `canvas` | 11.73 | 4.5 |
| `ink` | `surface` | 15.07 | 4.5 |
| `ink` | `surface-hover` | 13.19 | 4.5 |
| `ink` | `surface-sunken` | 8.50 | 4.5 |
| `ink` | `accent-soft` | 10.53 | 4.5 |
| `ink` | `citation-mark` | 12.45 | 4.5 |
| `ink` | `citation-mark-active` | 9.32 | 4.5 |
| `ink` | `no-match-soft` | 12.79 | 4.5 |
| `ink` | `busy-soft` | 12.24 | 4.5 |
| `ink` | `success-soft` | 12.44 | 4.5 |
| `ink` | `danger-soft` | 12.48 | 4.5 |
| `ink-muted` | `canvas` | 6.48 | 4.5 |
| `ink-muted` | `surface` | 8.32 | 4.5 |
| `ink-muted` | `surface-hover` | 7.28 | 4.5 |
| `ink-muted` | `surface-sunken` | 4.69 | 4.5 |
| `ink-muted` | `accent-soft` | 5.81 | 4.5 |
| `on-fill` | `accent` | 8.52 | 4.5 |
| `on-fill` | `accent-hover` | 12.16 | 4.5 |
| `on-fill` | `danger` | 7.52 | 4.5 |
| `on-fill` | `danger-hover` | 10.57 | 4.5 |
| `accent` | `canvas` | 6.63 | 4.5 |
| `accent` | `surface` | 8.52 | 4.5 |
| `accent` | `surface-hover` | 7.46 | 4.5 |
| `accent` | `accent-soft` | 5.96 | 4.5 |
| `citation` | `surface` | 9.99 | 4.5 |
| `citation` | `surface-hover` | 8.74 | 4.5 |
| `citation` | `citation-mark` | 8.25 | 4.5 |
| `citation` | `citation-mark-active` | 6.17 | 4.5 |
| `success` | `accent-soft` | 4.98 | 4.5 |
| `busy` | `accent-soft` | 5.03 | 4.5 |
| `danger` | `accent-soft` | 5.25 | 4.5 |
| `no-match` | `surface` | 7.76 | 4.5 |
| `no-match` | `no-match-soft` | 6.58 | 4.5 |
| `busy` | `canvas` | 5.61 | 4.5 |
| `busy` | `surface` | 7.20 | 4.5 |
| `busy` | `busy-soft` | 5.85 | 4.5 |
| `success` | `canvas` | 5.54 | 4.5 |
| `success` | `surface` | 7.12 | 4.5 |
| `success` | `success-soft` | 5.88 | 4.5 |
| `danger` | `canvas` | 5.85 | 4.5 |
| `danger` | `surface` | 7.52 | 4.5 |
| `danger` | `danger-soft` | 6.23 | 4.5 |
| `line-strong` | `canvas` | 3.27 | 3 |
| `line-strong` | `surface` | 4.20 | 3 |
| `line-strong` | `surface-hover` | 3.67 | 3 |
| `line-strong` | `danger-soft` | 3.48 | 3 |
| `focus` | `danger-soft` | 7.06 | 3 |
| `focus` | `canvas` | 6.63 | 3 |
| `focus` | `surface` | 8.52 | 3 |
| `focus` | `surface-sunken` | 4.81 | 3 |
| `focus` | `accent-soft` | 5.96 | 3 |
| `focus` | `citation-mark` | 7.04 | 3 |
| `focus` | `citation-mark-active` | 5.27 | 3 |

Zwei Farben haben bewusst kein Paar: `line` trennt nur Bereiche, die auch ohne Linie erkennbar sind, und `overlay` trägt nie Schrift. Der Marker hebt sich von weißem Papier kaum ab (1,21). Deshalb steht er nie allein: Zitatmarken tragen eine Ziffer, markierte Stellen zusätzlich eine Unterstreichung in `citation`.

## Marker

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--background-image-marker` | `linear-gradient(100deg, transparent 0.2em, var(--color-citation-mark) 0.22em calc(100% - 0.22em), transparent calc(100% - 0.2em))` | `bg-marker` | Markerstrich mit schrägen Enden, für Zitatmarken und zitierte Stellen. Eine Stelle bekommt dazu `bg-no-repeat box-decoration-clone px-1` |
| `--background-image-marker-active` | `linear-gradient(100deg, transparent 0.2em, var(--color-citation-mark-active) 0.22em calc(100% - 0.22em), transparent calc(100% - 0.2em))` | `bg-marker-active` | Derselbe Strich für das offene Zitat |

## Schriften

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--font-sans` | `var(--font-atkinson), system-ui, sans-serif` | `font-sans` | Atkinson Hyperlegible Next. Die App spricht: Oberfläche, Fragen, Antworten |
| `--font-source` | `var(--font-literata), Georgia, serif` | `font-source` | Literata. Die Quelle spricht: nur wörtliche Auszüge aus PDFs |
| `--font-weight-normal` | `400` | `font-normal` | Fließtext |
| `--font-weight-semibold` | `600` | `font-semibold` | Buttons, Namen in Listen, Hervorhebung. Überschriften bringen es selbst mit |

## Schriftgrößen

Eine Utility setzt Größe, Zeilenhöhe, Laufweite und Schnitt zusammen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--text-caption` | `0.8125rem` | `text-caption` | 13 px. Datum, Seitenzahl, Zähler |
| `--text-caption--line-height` | `1.4` | `text-caption` | |
| `--text-label` | `0.9375rem` | `text-label` | 15 px. Buttons, Tabs, Menüs, Feldbeschriftung, Quellenliste |
| `--text-label--line-height` | `1.4` | `text-label` | |
| `--text-quote` | `1rem` | `text-quote` | 16 px. Auszug aus einer Quelle, zusammen mit `font-source` |
| `--text-quote--line-height` | `1.65` | `text-quote` | |
| `--text-body` | `1.0625rem` | `text-body` | 17 px. Fragen, Antworten, Text in Feldern (unter 16 px zoomt iOS beim Tippen) |
| `--text-body--line-height` | `1.6` | `text-body` | |
| `--text-title` | `1.25rem` | `text-title` | 20 px. Titel von Dialog, Leerzustand und Bereich |
| `--text-title--line-height` | `1.3` | `text-title` | |
| `--text-title--letter-spacing` | `-0.01em` | `text-title` | |
| `--text-title--font-weight` | `600` | `text-title` | |
| `--text-heading` | `1.75rem` | `text-heading` | 28 px. Titel einer Seite |
| `--text-heading--line-height` | `1.2` | `text-heading` | |
| `--text-heading--letter-spacing` | `-0.02em` | `text-heading` | |
| `--text-heading--font-weight` | `600` | `text-heading` | |
| `--text-display` | `2.5rem` | `text-display` | 40 px. Einmal pro Seite, nur auf Login und leerer Startseite |
| `--text-display--line-height` | `1.1` | `text-display` | |
| `--text-display--letter-spacing` | `-0.03em` | `text-display` | |
| `--text-display--font-weight` | `600` | `text-display` | |

## Abstände

Die Zahl ist wie bei Tailwind ein Vielfaches von 4 px. Es gibt nur diese Stufen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--spacing-0` | `0rem` | `p-0` | Abstand aufheben |
| `--spacing-1` | `0.25rem` | `gap-1` | 4 px. Innerhalb einer Marke, Symbol zu kurzem Text |
| `--spacing-2` | `0.5rem` | `gap-2` | 8 px. Zusammengehöriges: Label und Feld, Titel und Nebenangabe |
| `--spacing-3` | `0.75rem` | `px-3` | 12 px. Innen in Feldern, Menüpunkten und Listenzeilen |
| `--spacing-4` | `1rem` | `p-4` | 16 px. Rand der Seite auf dem Handy, innen in Bereichen und Buttons |
| `--spacing-6` | `1.5rem` | `p-6` | 24 px. Innen in Dialogen, Rand ab `tablet` |
| `--spacing-8` | `2rem` | `gap-8` | 32 px. Zwischen zwei Nachrichten im Chat |
| `--spacing-12` | `3rem` | `gap-12` | 48 px. Zwischen Abschnitten einer Seite |
| `--spacing-16` | `4rem` | `py-16` | 64 px. Luft um Leerzustand und Login |
| `--spacing-icon` | `1.25rem` | `size-icon` | 20 px. Symbole |
| `--spacing-target` | `2.75rem` | `min-h-target` | 44 px. Mindesthöhe und Mindestbreite jedes Bedienelements |

## Breiten

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--container-rail` | `18rem` | `w-rail` | 288 px. Quellenliste ab `tablet` |
| `--container-popover` | `20rem` | `max-w-popover` | 320 px. Popover mit Auszug, Menü, Toast. Passt mit Rand auf 375 px |
| `--container-dialog` | `28rem` | `max-w-dialog` | 448 px. Dialog, Login |
| `--container-reading` | `38rem` | `max-w-reading` | 608 px. Lesespalte im Chat, rund 70 Zeichen pro Zeile |

## Radien

Papier ist eckig, Bedienelemente sind rund. Für Kreise bleibt `rounded-full` von Tailwind.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--radius-page` | `0.125rem` | `rounded-page` | 2 px. PDF-Seite, Auszug aus einer Quelle |
| `--radius-control` | `0.5rem` | `rounded-control` | 8 px. Button, Feld, Listenzeile, Meldung |
| `--radius-panel` | `0.875rem` | `rounded-panel` | 14 px. Dialog, Popover, Menü, Toast |

## Schatten

Einen Schatten hat nur, was lose auf der Fläche liegt. Bereiche und Listen haben keinen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--shadow-page` | `0 1px 2px #0c2a3240, 0 6px 16px -6px #0c2a3259` | `shadow-page` | PDF-Seite im Viewer |
| `--shadow-popup` | `0 2px 4px #0c2a321f, 0 12px 28px -8px #0c2a3266` | `shadow-popup` | Menü, Popover, Tooltip, Toast |
| `--shadow-dialog` | `0 4px 8px #0c2a321f, 0 32px 64px -16px #0c2a3280` | `shadow-dialog` | Dialog |

## Bewegung

Bei `prefers-reduced-motion: reduce` setzt `globals.css` alle Dauern auf 0 und beide Animationen auf `none`.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--transition-duration-quick` | `120ms` | `duration-quick` | Farbe unter Maus und Fokus |
| `--transition-duration-move` | `240ms` | `duration-move` | Etwas öffnet, schließt oder verschiebt sich |
| `--ease-enter` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | `ease-enter` | Erscheinen: schnell los, sanft an |
| `--ease-exit` | `cubic-bezier(0.5, 0, 0.9, 0.4)` | `ease-exit` | Verschwinden |
| `--default-transition-duration` | `var(--transition-duration-quick)` | `transition-colors` | Gilt, wenn keine Dauer angegeben ist |
| `--default-transition-timing-function` | `var(--ease-enter)` | `transition-colors` | Gilt, wenn kein Verlauf angegeben ist |
| `--animate-mark` | `mark 480ms var(--ease-enter) both` | `animate-mark` | Der Marker streicht die Stelle an, einmal nach dem Sprung vom Zitat |
| `--animate-busy` | `busy 1.4s ease-in-out infinite` | `animate-busy` | Etwas lädt: Platzhalter und Statuspunkt pulsieren. Nie auf Schrift, sie wäre zwischendurch zu blass |

## Breakpoints

Klassen ohne Präfix gelten ab 375 px.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--breakpoint-tablet` | `48rem` | `tablet:flex` | Ab 768 px. Zwei Bereiche nebeneinander statt Tabs |
| `--breakpoint-desktop` | `75rem` | `desktop:flex` | Ab 1200 px. Quellen, Chat und Viewer nebeneinander |

## Ebenen

`z-10` und andere Zahlen kann Tailwind nicht abschalten. Benutzt werden trotzdem nur diese Namen.

| Token | Wert | Utility | Verwendung |
| --- | --- | --- | --- |
| `--z-index-sticky` | `10` | `z-sticky` | Kopfzeile, Tabs, Eingabefeld beim Scrollen |
| `--z-index-dialog` | `20` | `z-dialog` | Dialog und seine Abdunkelung |
| `--z-index-popup` | `30` | `z-popup` | Menü, Popover, Tooltip, auch innerhalb eines Dialogs |
| `--z-index-toast` | `40` | `z-toast` | Toast, immer sichtbar |
