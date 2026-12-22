import {
  getDocument,
  GlobalWorkerOptions,
  TextLayer,
  type PDFPageProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";

/**
 * pdf.js mit allem, was es nachlädt. Nur über `import()` benutzen: Zusammen ist das mehr als der Rest der App,
 * und gebraucht wird es erst, wenn jemand ein Dokument öffnet.
 *
 * Skripte und Formulare in einem PDF laufen nicht. Dafür bräuchte pdf.js seine Sandbox und die Ebene für
 * Anmerkungen, beides fehlt hier. Links sind deshalb nur Text.
 */
GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  import.meta.url,
).href;

/**
 * CMaps für ostasiatische Schriften, Ersatz für nicht eingebettete Schriften, Decoder für JPEG 2000 und JBIG2.
 * Der Build legt sie zu seinen Dateien, next.config.ts macht aus `?url` die Adresse.
 */
const ASSETS = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(
      [
        "/node_modules/pdfjs-dist/cmaps/*.bcmap",
        "/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
        "/node_modules/pdfjs-dist/wasm/{openjpeg,jbig2}.wasm",
      ],
      { query: "?url", import: "default", eager: true },
    ),
  ).map(([path, url]) => [path.split("/").at(-1), url]),
);

class BundledAssets {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const url = ASSETS[filename];
    if (!url) throw new Error(`pdf.js verlangt ${filename}, das fehlt`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${filename}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

export type Pdf = {
  pages: PDFPageProxy[];
  paint: typeof paint;
  layText: typeof layText;
  close: () => void;
};

/**
 * Ein Bild kostet entpackt 4 Byte pro Pixel, egal wie klein die Datei ist. Größere lässt pdf.js weg, sonst
 * nimmt eine Datei mit 1 MB dem Browser mehrere GB. Ein Scan in A3 mit 600 dpi hat 70 Millionen Pixel.
 */
const MAX_IMAGE_PIXELS = 75_000_000;

/**
 * `maxImageSize` sieht die Maske eines Bildes nicht, entpackt wird aber in der Größe der größeren von beiden.
 * Was darüber liegt, verkleinert pdf.js deshalb beim Entpacken. Die Maske selbst liest es trotzdem ganz.
 * 16,7 Millionen Pixel verträgt auch ein Canvas in Safari auf dem iPhone.
 */
const MAX_CANVAS_PIXELS = 2 ** 24;

async function load(file: Blob) {
  return getDocument({
    data: await file.arrayBuffer(),
    BinaryDataFactory: BundledAssets,
    useWorkerFetch: false,
    cMapPacked: true,
    maxImageSize: MAX_IMAGE_PIXELS,
    canvasMaxAreaInBytes: MAX_CANVAS_PIXELS * 4,
    verbosity: 0,
  });
}

/** Öffnet ein PDF mit allen Seiten. Ihre Größe steht damit fest, bevor die erste zu sehen ist. */
export async function openPdf(file: Blob): Promise<Pdf> {
  const task = await load(file);
  const close = () => void task.destroy();
  try {
    const document = await task.promise;
    const pages = await Promise.all(
      Array.from({ length: document.numPages }, (_, index) =>
        document.getPage(index + 1),
      ),
    );
    return { pages, paint, layText, close };
  } catch (error) {
    close();
    throw error;
  }
}

/** Schärfer sieht es niemand, und Safari auf dem iPhone gibt einer Seite nur wenig Speicher. */
const MAX_PIXEL_RATIO = 2.5;

/** Zeichnet eine Seite in der angegebenen Breite. `cancel` bricht ab, `done` scheitert dann. */
function paint(page: PDFPageProxy, canvas: HTMLCanvasElement, width: number) {
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  const viewport = page.getViewport({
    scale: (width * ratio) / page.getViewport({ scale: 1 }).width,
  });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const task = page.render({ canvas, viewport });
  return { done: task.promise, cancel: () => task.cancel() };
}

/** Ein PDF kann endlos zeichnen lassen und dabei immer mehr Speicher belegen (Audit 2, Fund 5). */
const DRAW_MS = 6_000;

/** Zeichnet nur die erste Seite, ohne sie anzuzeigen. Was unter `maxHeight` liegt, fehlt. */
export async function drawFirstPage(
  file: Blob,
  size: { width: number; maxHeight: number },
): Promise<HTMLCanvasElement> {
  const task = await load(file);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Die erste Seite braucht zu lange")),
      DRAW_MS,
    );
  });
  try {
    return await Promise.race([draw(), tooSlow]);
  } finally {
    clearTimeout(timer);
    // Beendet auch, was noch zeichnet.
    await task.destroy();
  }

  async function draw() {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({
      scale: size.width / page.getViewport({ scale: 1 }).width,
    });
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = Math.min(Math.ceil(viewport.height), size.maxHeight);
    await page.render({ canvas, viewport }).promise;
    return canvas;
  }
}

/** Legt den Text unsichtbar über die Seite: zum Markieren, Kopieren und für Screenreader. */
function layText(page: PDFPageProxy, container: HTMLElement) {
  const layer = new TextLayer({
    textContentSource: page.streamTextContent(),
    container,
    viewport: page.getViewport({ scale: 1 }),
  });
  return { done: layer.render(), cancel: () => layer.cancel() };
}
