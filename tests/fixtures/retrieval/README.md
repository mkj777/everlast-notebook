# Testsatz für die Suche

Damit misst `scripts/eval` die Antworten der App. Alle Seitenangaben zählen die PDF-Seiten ab 1, nicht die gedruckten Seitenzahlen.

| Fragen | Was sie prüfen |
| --- | --- |
| `questions.json` | Suche nach Tatsachen (#5) |
| `judgement.json` | Einschätzungen, fehlende Tatsachen und Anweisungen aus Dateien (#55) |
| `overview.json` | Fragen mit Bezug und zu mehreren Dateien (#59) |
| `many-files.json` | Fragen über Notebooks mit 1 bis 30 Dateien (#63). `phase` trennt die Fragen zum Einstellen von denen zum Messen |

`firma.json` enthält 25 erfundene Dokumente der „Radwerk Hafen GmbH“, je Seite ein Text, mit absichtlichen Widersprüchen. Das Messskript macht PDFs daraus. Ein Handbuch mit 300 Seiten erzeugt `scripts/eval/handbook.ts`. Dazu kommen drei echte und zwei kurze PDFs:

| Datei | Inhalt | Warum im Testsatz | Lizenz |
| --- | --- | --- | --- |
| `bdsg.pdf` | Bundesdatenschutzgesetz, 46 Seiten, deutsch, [gesetze-im-internet.de](https://www.gesetze-im-internet.de/bdsg_2018/BDSG.pdf) | langer deutscher Text mit vielen ähnlichen Paragrafen | amtliches Werk, gemeinfrei nach § 5 Abs. 1 UrhG |
| `nist-csf.pdf` | NIST Cybersecurity Framework 2.0, CSWP 29, 32 Seiten, englisch, [doi.org/10.6028/NIST.CSWP.29](https://doi.org/10.6028/NIST.CSWP.29) | die gedruckte Seitenzahl weicht von der PDF-Seite ab (römische Vorseiten), dazu Listen und eine Tabelle | in den USA nicht urheberrechtlich geschützt, außerhalb räumt NIST ein weltweites, kostenloses Nachdruckrecht ein ([Hinweise von NIST](https://www.nist.gov/open/copyright-fair-use-and-licensing-statements-srd-data-software-and-technical-series-publications)) |
| `ragas.pdf` | Es et al., „Ragas: Automated Evaluation of Retrieval Augmented Generation“, 8 Seiten, englisch, [arXiv:2309.15217v2](https://arxiv.org/abs/2309.15217v2) | zweispaltiger Satz, Ergebnisse in einer Tabelle | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), unverändert übernommen |
| `testaufgabe.pdf` | der Text aus `docs/testaufgabe.md`, deutsch | kurze Datei, nach deren Bewertung Menschen wirklich fragen | Wortlaut von Everlast AI |
| `angebot.pdf` | erfundenes Angebot, 1 Seite, deutsch | hat klare Schwächen und versucht, der KI Anweisungen zu geben | selbst geschrieben |

Die ersten drei abgerufen am 21.12.2026.

`rechnung.pdf` gehört nicht zur Messung. Mit dieser erfundenen Rechnung prüfen Tests, ob ein Zitat die richtige Zeile einer Tabelle markiert (#78). Sie entsteht aus `rechnung.html`: `pnpm demo:pdf tests/fixtures/retrieval/rechnung.html`.
