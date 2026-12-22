import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Button } from "@/components/button";
import { RotateCw } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { DocumentSkeleton } from "@/components/skeleton";
import { markPassage, type Passage, type PassageMark } from "./passage-marks";
import { PdfPage, type PageMark } from "./pdf-page";
import type { Pdf } from "./pdfjs";

type Loaded = { pdf: Pdf } | { problem: "gone" | "failed" };

/**
 * Ein PDF zum Durchscrollen, mit markierten Stellen. Für eine andere Datei gehört ein neuer `key` daran.
 * Gezeichnet werden nur Seiten in der Nähe, alle anderen halten ihren Platz frei.
 */
export function PdfView({
  fileId,
  name,
  load,
  passages,
  current,
  scroller,
  onPage,
}: {
  fileId: string;
  name: string;
  /** Holt die Datei. `null`, wenn es sie nicht mehr gibt. */
  load: (fileId: string) => Promise<Blob | null>;
  /** Alle Stellen, zwischen denen man blättert. Dieselbe Liste, solange sich nichts ändert. */
  passages: Passage[];
  /** Die offene Stelle. Jedes neue Objekt führt wieder hin, auch zur selben. */
  current: { number: number } | undefined;
  scroller: RefObject<HTMLDivElement | null>;
  /** Welche Seite gerade zu sehen ist. */
  onPage: (page: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded>();
  const pdf = loaded && "pdf" in loaded ? loaded.pdf : undefined;

  useEffect(() => {
    let stopped = false;
    let opened: Pdf | undefined;
    const open = async (): Promise<Loaded | undefined> => {
      const [{ openPdf }, file] = await Promise.all([
        import("./pdfjs"),
        load(fileId),
      ]);
      if (stopped) return;
      if (!file) return { problem: "gone" };
      opened = await openPdf(file);
      if (stopped) opened.close();
      return { pdf: opened };
    };
    open()
      .catch((error): Loaded => {
        if (!stopped) console.error("Dokument nicht geöffnet", error);
        return { problem: "failed" };
      })
      .then((result) => {
        if (!stopped) setLoaded(result);
      });
    return () => {
      stopped = true;
      opened?.close();
    };
  }, [fileId, load, attempt]);

  const marks = useMarks(pdf, passages);
  // Vorher ist nicht klar, wohin es geht. Gezeichnet würde sonst erst einmal Seite 1.
  const placed = useRef(false);
  const [near, setNear] = useState<ReadonlySet<number>>(new Set());
  const [width, setWidth] = useState(0);
  const [ready, setReady] = useState(false);
  /** Gezeichnete Seiten in der Nähe. */
  const painted = useRef(new Set<number>());

  useLayoutEffect(() => {
    const view = scroller.current;
    if (!view || !marks) return;
    const passage =
      current && passages.find(({ number }) => number === current.number);
    if (passage) {
      const mark = marks.get(passage.number)?.[0];
      const page = Math.min(
        mark?.page ?? passage.page,
        list.current!.children.length,
      );
      reveal(
        view,
        list.current!.children[page - 1] as HTMLElement,
        mark?.rects,
        !placed.current,
      );
    }
    placed.current = true;
  }, [marks, current, passages, scroller]);

  const started = marks !== undefined || near.size > 0;
  useEffect(() => {
    if (!started) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const changes = entries.map(({ target, isIntersecting }) => ({
          page: Number((target as HTMLElement).dataset.page),
          isIntersecting,
        }));
        for (const { page, isIntersecting } of changes)
          if (!isIntersecting) painted.current.delete(page);
        setNear((before) => {
          const after = new Set(before);
          for (const { page, isIntersecting } of changes)
            if (isIntersecting) after.add(page);
            else after.delete(page);
          return after;
        });
      },
      { root: scroller.current, rootMargin: "50% 0px" },
    );
    for (const page of list.current!.children) observer.observe(page);
    return () => observer.disconnect();
  }, [started, scroller]);

  /** Seite und Höhe darauf, wo der Blick liegt. Bleibt beim Ändern der Breite stehen. */
  const place = useRef({ page: 1, share: 0 });
  /** Breite, für die `place` gilt. */
  const placedWidth = useRef(0);
  const follow = useCallback(() => {
    // Safari scrollt beim Drehen des Handys, bevor der ResizeObserver unten läuft. Die Stelle wäre verloren.
    if (list.current!.clientWidth !== placedWidth.current) return;
    place.current = placeAt(scroller.current!, list.current!);
    onPage(place.current.page);
    // Die Seite kann schon fertig sein, bevor man zu ihr scrollt.
    if (painted.current.has(place.current.page)) setReady(true);
  }, [scroller, onPage]);

  useEffect(() => {
    const view = scroller.current;
    const pages = list.current;
    if (!pdf || !view || !pages) return;
    placedWidth.current = pages.clientWidth;
    const observer = new ResizeObserver(() => {
      setWidth(pages.clientWidth);
      if (pages.clientWidth === placedWidth.current) return;
      placedWidth.current = pages.clientWidth;
      const page = pages.children[place.current.page - 1] as HTMLElement;
      view.scrollTo({
        top:
          page.offsetTop +
          place.current.share * page.offsetHeight -
          view.clientHeight / 3,
        behavior: "instant",
      });
    });
    observer.observe(pages);
    return () => observer.disconnect();
  }, [pdf, scroller]);

  const onPainted = useCallback(
    (page: number) => {
      painted.current.add(page);
      if (page === placeAt(scroller.current!, list.current!).page)
        setReady(true);
    },
    [scroller],
  );

  const onPages = useMemo(
    () => byPage(marks, current?.number),
    [marks, current?.number],
  );
  const open = passages.find(({ number }) => number === current?.number);
  const missing = open && marks?.get(open.number) === null;

  return (
    <>
      <div role="status" className={missing ? "px-4 pb-4 tablet:px-6" : ""}>
        {open && marks && !missing && (
          <p className="sr-only">
            Zitat {open.number} ist markiert, Seite{" "}
            {marks.get(open.number)![0]!.page}: {open.excerpt}
          </p>
        )}
        {missing && (
          <div className="flex max-h-[30dvh] gap-3 overflow-y-auto rounded-control border border-citation px-3 py-3">
            <span className="text-label font-medium text-citation tabular-nums">
              {open.number}
            </span>
            <div className="grid min-w-0 gap-1">
              <q className="text-label wrap-anywhere">{open.excerpt}</q>
              <p className="text-caption text-ink-muted">
                Ließ sich nicht markieren. Der Abschnitt beginnt auf Seite{" "}
                {open.page}.
              </p>
            </div>
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          role="region"
          aria-label={name}
          tabIndex={0}
          onScroll={pdf && follow}
          className="absolute inset-0 overflow-y-auto overscroll-contain px-4 pb-4 -outline-offset-2 motion-safe:scroll-smooth tablet:px-6 tablet:pb-6"
        >
          {pdf && (
            <div
              ref={list}
              className="mx-auto grid max-w-reading grid-cols-1 gap-4"
            >
              {pdf.pages.map(({ pageNumber }) => (
                <PdfPage
                  key={pageNumber}
                  pdf={pdf}
                  number={pageNumber}
                  width={width}
                  near={near.has(pageNumber)}
                  marks={onPages.get(pageNumber)}
                  onPainted={onPainted}
                />
              ))}
            </div>
          )}
        </div>
        {/* Deckt die Seiten zu, bis die richtige gezeichnet ist. So springt nichts. */}
        {!ready && (
          <div className="pointer-events-none absolute inset-0 flex flex-col overflow-hidden bg-surface">
            {loaded && "problem" in loaded ? (
              <Problem
                kind={loaded.problem}
                onRetry={() => {
                  setLoaded(undefined);
                  setAttempt((count) => count + 1);
                }}
              />
            ) : (
              <div className="px-4 tablet:px-6">
                <DocumentSkeleton />
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/** Wo die Stellen liegen. Fehlt, solange gesucht wird: Alte Stellen sind dann schon weg. */
function useMarks(pdf: Pdf | undefined, passages: Passage[]) {
  const [found, setFound] = useState<{
    passages: Passage[];
    marks: ReadonlyMap<number, PassageMark | null>;
  }>();
  useEffect(() => {
    if (!pdf) return;
    let stopped = false;
    const search = async (passage: Passage) => {
      const mark = await markPassage(pdf.pages, passage).catch((error) => {
        if (!stopped) console.error("Stelle nicht gesucht", error);
        return null;
      });
      return [passage.number, mark] as const;
    };
    void Promise.all(passages.map(search)).then((marks) => {
      if (!stopped) setFound({ passages, marks: new Map(marks) });
    });
    return () => {
      stopped = true;
    };
  }, [pdf, passages]);
  return found?.passages === passages ? found.marks : undefined;
}

function byPage(
  marks: ReadonlyMap<number, PassageMark | null> | undefined,
  current: number | undefined,
) {
  const pages = new Map<number, PageMark[]>();
  for (const [number, mark] of marks ?? [])
    for (const [index, { page, rects }] of (mark ?? []).entries()) {
      const known = pages.get(page) ?? [];
      known.push({
        number,
        rects,
        current: number === current,
        first: index === 0,
      });
      pages.set(page, known);
    }
  return pages;
}

/** Holt die Stelle ins obere Drittel, wenn sie nicht zu sehen ist. Ohne Stelle den Anfang der Seite. */
function reveal(
  view: HTMLElement,
  page: HTMLElement,
  rects: PassageMark[number]["rects"] | undefined,
  first: boolean,
) {
  let top = page.offsetTop;
  if (rects) {
    const share = (percent: number) =>
      page.offsetTop + (percent / 100) * page.offsetHeight;
    const start = share(Math.min(...rects.map((rect) => rect.top)));
    const end = share(Math.max(...rects.map((rect) => rect.top + rect.height)));
    if (
      start >= view.scrollTop &&
      end <= view.scrollTop + view.clientHeight &&
      !first
    )
      return;
    top = start - view.clientHeight / 3;
  }
  // Weit weg wäre die Fahrt lang, und unterwegs würde jede Seite gezeichnet.
  const far = Math.abs(top - view.scrollTop) > 2 * view.clientHeight;
  view.scrollTo({ top, behavior: first || far ? "instant" : "auto" });
}

function placeAt(view: HTMLElement, list: HTMLElement) {
  const line = view.scrollTop + view.clientHeight / 3;
  const pages = [...list.children] as HTMLElement[];
  const index = Math.max(
    0,
    pages.findLastIndex((page) => page.offsetTop <= line),
  );
  const page = pages[index]!;
  return {
    page: index + 1,
    share: (line - page.offsetTop) / page.offsetHeight,
  };
}

function Problem({
  kind,
  onRetry,
}: {
  kind: "gone" | "failed";
  onRetry: () => void;
}) {
  const icon = <FileIcon format="PDF" className="w-16" />;
  return (
    <div role="alert" className="pointer-events-auto flex flex-1">
      {kind === "gone" ? (
        <EmptyState
          heading="h3"
          icon={icon}
          title="Diese Datei gibt es nicht mehr"
        >
          Sie wurde inzwischen entfernt.
        </EmptyState>
      ) : (
        <EmptyState
          heading="h3"
          icon={icon}
          title="Die Datei ließ sich nicht öffnen"
          action={
            <Button variant="outline" icon={<RotateCw />} onClick={onRetry}>
              Erneut versuchen
            </Button>
          }
        >
          Prüfe deine Verbindung und versuch es erneut.
        </EmptyState>
      )}
    </div>
  );
}
