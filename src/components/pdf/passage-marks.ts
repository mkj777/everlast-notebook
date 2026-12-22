import type { PageViewport, PDFPageProxy } from "pdfjs-dist";
import type {
  TextContent,
  TextItem,
  TextStyle,
} from "pdfjs-dist/types/src/display/api";
import {
  locateCitation,
  type TextRange,
} from "@/modules/conversation/domain/locate-citation";

/** Eine zitierte Stelle, wie sie aus dem Verlauf kommt. */
export type Passage = {
  number: number;
  page: number;
  quotedText: string;
  excerpt: string;
};

/** Ein Rechteck auf der Seite, in Prozent ihrer Breite und Höhe. */
export type Rect = { left: number; top: number; width: number; height: number };

/** Wo eine Stelle markiert wird. Sie kann auf der nächsten Seite weitergehen. */
export type PassageMark = { page: number; rects: Rect[] }[];

/** Mehrere Zitate stehen oft auf derselben Seite. */
const known = new WeakMap<PDFPageProxy, Promise<TextContent>>();
function textOf(page: PDFPageProxy): Promise<TextContent> {
  let text = known.get(page);
  if (!text) known.set(page, (text = page.getTextContent()));
  return text;
}

/** Sucht die Stelle auf der genannten Seite und der danach. `null`, wenn sie dort nicht sicher zu finden ist. */
export async function markPassage(
  pages: PDFPageProxy[],
  passage: Passage,
): Promise<PassageMark | null> {
  const texts = await Promise.all(
    pages.slice(passage.page - 1, passage.page + 1).map(async (page) => {
      const { items, styles } = await textOf(page);
      return {
        page: page.pageNumber,
        proxy: page,
        texts: items.filter((item): item is TextItem => "str" in item),
        styles,
      };
    }),
  );
  const ranges = locateCitation(
    passage,
    texts.map(({ page, texts }) => ({
      page,
      items: texts.map(({ str }) => str),
    })),
  );
  if (!ranges) return null;
  return texts
    .map(({ page, proxy, texts, styles }) => {
      const viewport = proxy.getViewport({ scale: 1 });
      const boxes = ranges
        .filter((range) => range.page === page)
        .map((range) => {
          const item = texts[range.item]!;
          return boxOf(item, range, styles[item.fontName], viewport);
        });
      return {
        page,
        rects: toLines(boxes).map((box) => toRect(box, viewport)),
      };
    })
    .filter(({ rects }) => rects.length > 0);
}

type Box = { left: number; top: number; right: number; bottom: number };

let measuring: CanvasRenderingContext2D | null | undefined;

/** Anteil der Breite, den der Anfang eines Textes einnimmt. pdf.js kennt nur die Breite des ganzen Stücks. */
function share(text: string, end: number, fontFamily: string): number {
  if (end === 0 || end === text.length) return end && 1;
  measuring ??= document.createElement("canvas").getContext("2d");
  if (!measuring) return end / text.length;
  measuring.font = `100px ${fontFamily}`;
  return (
    measuring.measureText(text.slice(0, end)).width /
    measuring.measureText(text).width
  );
}

function boxOf(
  { str, dir, width, height, transform }: TextItem,
  { start, end }: TextRange,
  style: TextStyle | undefined,
  viewport: PageViewport,
): Box {
  const [a, b, c, d, x, y] = transform as number[];
  const size = Math.hypot(c!, d!) || 1;
  const run = Math.hypot(a!, b!) || 1;
  // Richtung der Schrift und nach oben. Gedrehter Text und gedrehte Seiten stimmen so auch.
  const along = [a! / run, b! / run] as const;
  const up = [c! / size, d! / size] as const;
  const family = style?.fontFamily ?? "sans-serif";
  let from = share(str, start, family) * width;
  let to = share(str, end, family) * width;
  if (dir === "rtl") [from, to] = [width - to, width - from];
  let bottom = (style?.descent || -0.22) * size;
  let top = (style?.ascent || 0.9) * size;
  // Senkrechte Schrift läuft vom Ansatzpunkt nach unten. Markiert wird dann das ganze Stück.
  if (style?.vertical)
    [from, to, bottom, top] = [-size / 2, size / 2, -height, 0];

  const corners = [
    [from, bottom],
    [from, top],
    [to, bottom],
    [to, top],
  ].map(([u, v]) =>
    viewport.convertToViewportPoint(
      x! + along[0] * u! + up[0] * v!,
      y! + along[1] * u! + up[1] * v!,
    ),
  );
  const xs = corners.map((corner) => corner[0] as number);
  const ys = corners.map((corner) => corner[1] as number);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

/** Stücke einer Zeile werden ein Rechteck. Zwischen Spalten und Zellen bleibt die Lücke. */
function toLines(boxes: Box[]): Box[] {
  const lines: Box[] = [];
  for (const box of boxes) {
    const last = lines.at(-1);
    const height = box.bottom - box.top;
    const sameLine =
      last &&
      Math.min(last.bottom, box.bottom) - Math.max(last.top, box.top) >
        height / 2 &&
      box.left - last.right < height &&
      last.left - box.right < height;
    if (!sameLine) lines.push({ ...box });
    else {
      last.left = Math.min(last.left, box.left);
      last.right = Math.max(last.right, box.right);
      last.top = Math.min(last.top, box.top);
      last.bottom = Math.max(last.bottom, box.bottom);
    }
  }
  return lines;
}

const toRect = (box: Box, { width, height }: PageViewport): Rect => ({
  left: (100 * box.left) / width,
  top: (100 * box.top) / height,
  width: (100 * (box.right - box.left)) / width,
  height: (100 * (box.bottom - box.top)) / height,
});
