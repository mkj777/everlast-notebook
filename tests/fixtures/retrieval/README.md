# Testsatz für die Suche

Drei echte und zwei kurze PDFs. `questions.json` prüft die Suche nach Tatsachen (Issue #5), `judgement.json` Einschätzungen, fehlende Tatsachen und Anweisungen aus Dateien (Issue #55), `overview.json` Fragen mit Bezug und zu mehreren Dateien (Issue #59). Damit misst `scripts/eval` die Antworten von Gemini File Search. Alle Seitenangaben zählen die PDF-Seiten ab 1, nicht die gedruckten Seitenzahlen.

| Datei | Inhalt | Warum im Testsatz | Lizenz |
| --- | --- | --- | --- |
| `bdsg.pdf` | Bundesdatenschutzgesetz, 46 Seiten, deutsch, [gesetze-im-internet.de](https://www.gesetze-im-internet.de/bdsg_2018/BDSG.pdf) | langer deutscher Text mit vielen ähnlichen Paragrafen | amtliches Werk, gemeinfrei nach § 5 Abs. 1 UrhG |
| `nist-csf.pdf` | NIST Cybersecurity Framework 2.0, CSWP 29, 32 Seiten, englisch, [doi.org/10.6028/NIST.CSWP.29](https://doi.org/10.6028/NIST.CSWP.29) | die gedruckte Seitenzahl weicht von der PDF-Seite ab (römische Vorseiten), dazu Listen und eine Tabelle | in den USA nicht urheberrechtlich geschützt, außerhalb räumt NIST ein weltweites, kostenloses Nachdruckrecht ein ([Hinweise von NIST](https://www.nist.gov/open/copyright-fair-use-and-licensing-statements-srd-data-software-and-technical-series-publications)) |
| `ragas.pdf` | Es et al., „Ragas: Automated Evaluation of Retrieval Augmented Generation“, 8 Seiten, englisch, [arXiv:2309.15217v2](https://arxiv.org/abs/2309.15217v2) | zweispaltiger Satz, Ergebnisse in einer Tabelle | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), unverändert übernommen |
| `testaufgabe.pdf` | der Text aus `docs/testaufgabe.md`, deutsch | kurze Datei, nach deren Bewertung Menschen wirklich fragen | Wortlaut von Everlast AI |
| `angebot.pdf` | erfundenes Angebot, 1 Seite, deutsch | hat klare Schwächen und versucht, der KI Anweisungen zu geben | selbst geschrieben |

Die ersten drei abgerufen am 21.12.2026.
