# Testdateien für den Upload

Alle Dateien erzeugt `node tests/fixtures/upload/generate.ts`, ohne fremde Inhalte.

| Datei | Erwartetes Ergebnis |
| --- | --- |
| `gut.pdf` | bereit, 1 Seite |
| `kein-pdf.pdf` | `not_pdf`: HTML mit der Endung `.pdf` |
| `kaputt.pdf` | `damaged`: beginnt richtig und ist dann abgeschnitten |
| `passwort.pdf` | `password_protected`: öffnet sich nur mit „geheim“ |
| `scan.pdf` | `no_text`: vier Bilder mit je einem kurzen Stempel als Text |
| `301-seiten.pdf` | `too_many_pages`, erlaubt sind 300 |
| `speicherbombe.pdf` | `too_complex`: wenige KB, entpackt 1 GB |
| `spaete-bombe.pdf` | `too_complex`: Seite 1 ist harmlos, die Bombe steckt in Seite 2 |
| `bildbombe.pdf` | bereit, 1 Seite. Das Bild mit 80 Millionen Pixeln lässt der Viewer weg |
| `maskenbombe.pdf` | bereit, 1 Seite. Die Maske mit 100 Millionen Pixeln zeichnet der Viewer verkleinert |
| `verschachtelt.pdf` | bereit, 1 Seite. Sie zu zeichnen dauert ewig, Schließen beendet es |
| `textflut.pdf` | `too_complex`: auf Seite 2 stehen rund 150.000 Zeichen |

Für `too_large` gibt es keine Datei im Repo. Der Test hängt an `gut.pdf` so viele Leerzeichen an, dass sie über 20 MB liegt.
