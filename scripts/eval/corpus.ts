import { openAsBlob } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WorkerPdfReader } from "@/modules/sources/infrastructure/worker-pdf-reader";
import { checkPdf } from "@/modules/sources/application/check-pdf";
import { pdf } from "../../tests/live/pdf.ts";
import { handbook } from "./handbook.ts";

const FIXTURES = new URL("../../tests/fixtures/retrieval/", import.meta.url);

export const readFixture = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(new URL(name, FIXTURES), "utf8"));

const REAL = ["bdsg", "nist-csf", "ragas", "testaufgabe", "angebot"];

/** Die Seiten aller Dateien, gelesen aus dem PDF wie in der App. */
export async function readCorpus(): Promise<Map<string, string[]>> {
  const written = {
    ...(await readFixture<Record<string, string[]>>("firma.json")),
    handbuch: handbook(),
  };
  const open = (path: string) =>
    openAsBlob(fileURLToPath(new URL(path, FIXTURES)));
  const files: [string, Blob][] = [
    ...Object.entries(written).map(
      ([id, pages]) => [id, pdf(...pages)] as [string, Blob],
    ),
    ...(await Promise.all(
      REAL.map(async (id) => [id, await open(`${id}.pdf`)] as [string, Blob]),
    )),
    ["gaestemappe", await open("../../../scripts/demo/gaestemappe.pdf")],
  ];
  const reader = new WorkerPdfReader();
  const read = await Promise.all(
    files.map(async ([id, blob]) => {
      const checked = await checkPdf(blob, reader);
      if ("error" in checked) throw new Error(`${id}: ${checked.error}`);
      return [id, checked.pages] as const;
    }),
  );
  return new Map(read);
}
