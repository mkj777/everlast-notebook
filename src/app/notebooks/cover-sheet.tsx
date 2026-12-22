import { useEffect, useState } from "react";
import { FileIcon } from "@/components/file-icon";
import type { NotebookCover } from "@/modules/notebooks/domain/notebook";
import { coverUrl, ensureCover } from "./cover-api";

/**
 * Die erste Seite einer Datei, auf Papier wie im Dokument. Solange das Bild lädt oder wenn es keins gibt,
 * liegt dort ein dunkles Blatt, ohne Bild mit dem Datei-Icon.
 */
export function CoverSheet({
  cover,
  className,
}: {
  cover: NotebookCover;
  className: string;
}) {
  const [drawn, setDrawn] = useState(false);
  const [shown, setShown] = useState<"loading" | "yes" | "no">("loading");
  const { sourceId } = cover;
  const due = cover.image === "due";

  useEffect(() => {
    if (!due) return;
    let gone = false;
    void ensureCover(sourceId).then((exists) => {
      if (!gone) setDrawn(exists);
    });
    return () => void (gone = true);
  }, [due, sourceId]);

  const hasImage = (cover.image === "ready" || drawn) && shown !== "no";
  return (
    <span
      className={`relative block shrink-0 overflow-hidden rounded-t-paper transition-colors ${shown === "yes" ? "bg-paper" : "aspect-[1/1.414] bg-surface-hover"} ${className}`}
    >
      {hasImage ? (
        // `next/image` holte das Bild ohne Session und legte es in einen Cache.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          // Der Browser kann fertig sein, bevor React die Ereignisse hört.
          ref={(image) => {
            if (image?.complete)
              setShown(image.naturalWidth > 0 ? "yes" : "no");
          }}
          src={coverUrl(sourceId)}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setShown("yes")}
          onError={() => setShown("no")}
          className={`block w-full mix-blend-multiply transition-opacity duration-move ${shown === "yes" ? "" : "opacity-0"}`}
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center">
          <FileIcon format="PDF" className="w-12" />
        </span>
      )}
    </span>
  );
}
