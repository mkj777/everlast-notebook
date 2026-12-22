import { COVER } from "@/modules/sources/domain/cover";
import { call, downloadFile } from "./[id]/source-api";

/**
 * Deckblätter zeichnet der Browser, mit demselben pdf.js wie im Dokument. Der Server müsste dafür fremde PDFs
 * zeichnen und nicht nur lesen, das wäre ein neuer Angriffsweg (docs/security/audit-02-uploads.md, Fund 5).
 */

/** Hier hochgeladene Dateien, solange ihr Deckblatt fehlt. Sonst lädt der Browser sie dafür noch einmal. */
const uploaded = new Map<string, File>();

export const keepForCover = (sourceId: string, file: File) =>
  void uploaded.set(sourceId, file);

export const isKeptForCover = (sourceId: string) => uploaded.has(sourceId);

/** Was dieser Tab schon versucht hat. Klappt es nicht, versucht es der nächste Besuch. */
const attempts = new Map<string, Promise<boolean>>();
let last: Promise<unknown> = Promise.resolve();

/**
 * Zeichnet das Deckblatt einer bereiten Datei und speichert es. Eins nach dem anderen, damit die Seite
 * bedienbar bleibt. `true`, wenn es danach da ist. Wirft nicht: Ohne Bild steht dort das Datei-Icon.
 */
export function ensureCover(sourceId: string): Promise<boolean> {
  let attempt = attempts.get(sourceId);
  if (!attempt) {
    attempt = last.then(() =>
      makeCover(sourceId).catch((error: unknown) => {
        console.error("Deckblatt nicht gezeichnet", error);
        return false;
      }),
    );
    attempts.set(sourceId, attempt);
    last = attempt;
  }
  return attempt;
}

async function makeCover(sourceId: string): Promise<boolean> {
  const file = uploaded.get(sourceId);
  uploaded.delete(sourceId);
  // Im Hintergrund hält der Browser das Zeichnen an.
  await visible();
  const url = coverUrl(sourceId);
  const { status } = await call(url, { method: "POST" });
  if (status !== 201) return status === 200;

  const pdf = file ?? (await downloadFile(sourceId));
  if (!pdf) return false;
  const { drawFirstPage } = await import("@/components/pdf/pdfjs");
  const page = await whileVisible(() => drawFirstPage(pdf, COVER));
  const image = await toJpeg(page);
  if (!image) return false;
  const saved = await call(url, { method: "PUT", body: image });
  return saved.ok;
}

export const coverUrl = (sourceId: string) => `/api/sources/${sourceId}/cover`;

async function visible() {
  while (document.hidden)
    await new Promise((resolve) =>
      document.addEventListener("visibilitychange", resolve, { once: true }),
    );
}

/**
 * Zeichnet erst, wenn der Tab zu sehen ist. Scheitert es, weil er zwischendurch verschwand, zählt das nicht:
 * Beim Zurückkommen geht es von vorn los, ohne einen weiteren Versuch zu verbrauchen.
 */
async function whileVisible<T>(draw: () => Promise<T>): Promise<T> {
  for (;;) {
    await visible();
    let hidden = false;
    const watch = () => void (hidden ||= document.hidden);
    document.addEventListener("visibilitychange", watch);
    try {
      return await draw();
    } catch (error) {
      if (!hidden) throw error;
    } finally {
      document.removeEventListener("visibilitychange", watch);
    }
  }
}

/** Text braucht als JPEG viel Platz. Passt er nicht, darf das Bild gröber werden. */
async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
  for (const quality of [0.85, 0.7, 0.55, 0.4, 0.2]) {
    const image = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, COVER.type, quality),
    );
    if (image && image.size <= COVER.maxBytes) return image;
  }
  return null;
}
