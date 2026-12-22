import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// Erzeugt die Testdateien in diesem Ordner: node tests/fixtures/upload/generate.ts

type Body = string | Buffer;

/** Setzt Objekte zu einem PDF zusammen. Objekt 1 ist der Katalog. */
function pdf(objects: Body[], trailer = ""): Buffer {
  const parts = [Buffer.from("%PDF-1.7\n")];
  const offsets: number[] = [];
  let length = parts[0]!.length;
  for (const [index, body] of objects.entries()) {
    const part = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      Buffer.from(body),
      Buffer.from("\nendobj\n"),
    ]);
    offsets.push(length);
    length += part.length;
    parts.push(part);
  }
  const rows = offsets.map(
    (offset) => `${String(offset).padStart(10, "0")} 00000 n \n`,
  );
  const size = objects.length + 1;
  parts.push(
    Buffer.from(
      `xref\n0 ${size}\n0000000000 65535 f \n${rows.join("")}trailer\n` +
        `<</Size ${size}/Root 1 0 R${trailer}>>\nstartxref\n${length}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(parts);
}

const stream = (dict: string, data: Buffer) =>
  Buffer.concat([
    Buffer.from(`<<${dict}/Length ${data.length}>>\nstream\n`),
    data,
    Buffer.from("\nendstream"),
  ]);

const FONT = "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>";

/** PDF, dessen Seiten sich einen Inhalt teilen. */
function document(
  content: Buffer,
  { pages = 1, resources = `/Font<</F ${FONT}>>`, extra = [] as Body[] } = {},
) {
  const kids = Array.from({ length: pages }, (_, i) => `${i + 4} 0 R`);
  const page = `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 3 0 R/Resources<<${resources}>>>>`;
  return [
    "<</Type/Catalog/Pages 2 0 R>>",
    `<</Type/Pages/Count ${pages}/Kids[${kids.join(" ")}]>>`,
    content,
    ...kids.map(() => page),
    ...extra,
  ];
}

const text = (line: string) =>
  stream("", Buffer.from(`BT /F 12 Tf 72 760 Td (${line}) Tj ET`));

const LINE =
  "Dieses PDF hat eine Textebene mit genug Buchstaben, um daraus zu zitieren.";

/** Verlangt das Passwort „geheim“ zum Öffnen: AES-256 nach Revision 5. */
function encryption(id: Buffer) {
  const sha = (...parts: Buffer[]) =>
    createHash("sha256").update(Buffer.concat(parts)).digest();
  const fileKey = randomBytes(32);
  const wrap = (key: Buffer, data: Buffer, mode: string, iv: Buffer | null) => {
    const cipher = createCipheriv(mode, key, iv).setAutoPadding(false);
    return Buffer.concat([cipher.update(data), cipher.final()]);
  };
  const entry = (password: string, ...user: Buffer[]) => {
    const [check, salt] = [randomBytes(8), randomBytes(8)];
    const secret = Buffer.from(password);
    return {
      hash: Buffer.concat([sha(secret, check, ...user), check, salt]),
      key: wrap(
        sha(secret, salt, ...user),
        fileKey,
        "aes-256-cbc",
        Buffer.alloc(16),
      ),
    };
  };
  const user = entry("geheim");
  const owner = entry("noch geheimer", user.hash);
  const permissions = Buffer.concat([
    Buffer.from([0xfc, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
    Buffer.from("Tadb"),
    randomBytes(4),
  ]);
  const hex = (data: Buffer) => `<${data.toString("hex")}>`;
  return (
    `/ID[${hex(id)}${hex(id)}]/Encrypt<</Filter/Standard/V 5/R 5/Length 256/P -4` +
    `/U${hex(user.hash)}/UE${hex(user.key)}/O${hex(owner.hash)}/OE${hex(owner.key)}` +
    `/Perms${hex(wrap(fileKey, permissions, "aes-256-ecb", null))}` +
    "/CF<</StdCF<</CFM/AESV3/AuthEvent/DocOpen/Length 32>>>>/StmF/StdCF/StrF/StdCF>>"
  );
}

const good = pdf(document(text(LINE)));

/** Zwei Seiten: die erste harmlos, auf der zweiten steht `second`. */
function secondPage(second: Buffer) {
  const page = (content: number) =>
    `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${content} 0 R/Resources<</Font<</F ${FONT}>>>>>>`;
  return pdf([
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Count 2/Kids[3 0 R 4 0 R]>>",
    page(5),
    page(6),
    text(LINE),
    second,
  ]);
}

/** 1 GB Leerzeichen, zweimal gepackt. */
const bomb = deflateSync(
  deflateSync(Buffer.alloc(2 ** 30, " "), { level: 9 }),
  {
    level: 9,
  },
);

const files: Record<string, Buffer> = {
  "gut.pdf": good,
  "kein-pdf.pdf": Buffer.from(
    "<!doctype html><script>alert('Ich heiße nur .pdf')</script>\n",
  ),
  // Nach dem Kopf abgeschnitten, wie bei einem abgebrochenen Download.
  "kaputt.pdf": good.subarray(0, 60),
  "passwort.pdf": pdf(document(text(LINE)), encryption(randomBytes(16))),
  // Ein graues Bild und der Stempel, den Scanner-Apps gern dazuschreiben.
  "scan.pdf": pdf(
    document(
      stream(
        "",
        Buffer.from(
          "q 595 0 0 842 0 0 cm /I Do Q BT /F 8 Tf 20 20 Td (Scanned by ScanApp) Tj ET",
        ),
      ),
      {
        pages: 4,
        resources: `/Font<</F ${FONT}>>/XObject<</I 8 0 R>>`,
        extra: [
          stream(
            "/Type/XObject/Subtype/Image/Width 1/Height 1/ColorSpace/DeviceGray/BitsPerComponent 8",
            Buffer.from([0xcc]),
          ),
        ],
      },
    ),
  ),
  "301-seiten.pdf": pdf(document(text(LINE), { pages: 301 })),
  "speicherbombe.pdf": pdf(
    document(stream("/Filter[/FlateDecode/FlateDecode]", bomb)),
  ),
  "spaete-bombe.pdf": secondPage(
    stream("/Filter[/FlateDecode/FlateDecode]", bomb),
  ),
  // Acht Ebenen, jede zeichnet die nächste zehnmal: 100 Millionen Rechtecke. Text ist keiner darin, deshalb
  // merkt die Prüfung auf dem Server davon nichts.
  "verschachtelt.pdf": pdf(
    document(
      stream("", Buffer.from(`BT /F 12 Tf 72 760 Td (${LINE}) Tj ET /N Do`)),
      {
        resources: `/Font<</F ${FONT}>>/XObject<</N 5 0 R>>`,
        extra: Array.from({ length: 9 }, (_, level) =>
          stream(
            `/Type/XObject/Subtype/Form/BBox[0 0 600 900]/Resources<</XObject<</N ${level + 6} 0 R>>>>`,
            Buffer.from(level < 8 ? "/N Do ".repeat(10) : "0 0 5 5 re f"),
          ),
        ),
      },
    ),
  ),
  // Ein schwarzes Bild mit 10.000 mal 8.000 Pixeln über der halben Seite. Im Browser sind das 320 MB.
  "bildbombe.pdf": pdf(
    document(
      stream(
        "",
        Buffer.from(
          `BT /F 12 Tf 72 760 Td (${LINE}) Tj ET q 595 0 0 420 0 0 cm /I Do Q`,
        ),
      ),
      {
        resources: `/Font<</F ${FONT}>>/XObject<</I 5 0 R>>`,
        extra: [
          stream(
            "/Type/XObject/Subtype/Image/Width 10000/Height 8000/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/FlateDecode",
            deflateSync(Buffer.alloc((10_000 / 8) * 8_000), { level: 9 }),
          ),
        ],
      },
    ),
  ),
  // Ein Bild von einem Pixel mit einer Maske von 10.000 mal 10.000. Nur die Maske ist zu groß.
  "maskenbombe.pdf": pdf(
    document(
      stream(
        "",
        Buffer.from(
          `BT /F 12 Tf 72 760 Td (${LINE}) Tj ET q 595 0 0 420 0 0 cm /I Do Q`,
        ),
      ),
      {
        resources: `/Font<</F ${FONT}>>/XObject<</I 5 0 R>>`,
        extra: [
          stream(
            "/Type/XObject/Subtype/Image/Width 1/Height 1/ColorSpace/DeviceGray/BitsPerComponent 8/SMask 6 0 R",
            Buffer.from([0x00]),
          ),
          stream(
            "/Type/XObject/Subtype/Image/Width 10000/Height 10000/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/FlateDecode",
            deflateSync(Buffer.alloc((10_000 / 8) * 10_000, 0xff), {
              level: 9,
            }),
          ),
        ],
      },
    ),
  ),
  // 2.000 Zeilen übereinander, zusammen rund 150.000 Zeichen.
  "textflut.pdf": secondPage(
    stream(
      "/Filter/FlateDecode",
      deflateSync(
        `BT /F 12 Tf ${`1 0 0 1 72 760 Tm (${LINE}) Tj `.repeat(2_000)}ET`,
        {
          level: 9,
        },
      ),
    ),
  ),
};

for (const [name, data] of Object.entries(files))
  writeFileSync(join(import.meta.dirname, name), data);
