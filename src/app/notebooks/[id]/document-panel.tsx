import { useCallback, useMemo, useState, type RefObject } from "react";
import { Button } from "@/components/button";
import { DocumentHeader } from "@/components/document-header";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { PdfView } from "@/components/pdf/pdf-view";
import type { Citation } from "@/modules/conversation/domain/exchange";
import { canRetry, type SourceError } from "@/modules/sources/domain/source";
import {
  describe,
  displayName,
  isBusy,
  PROBLEMS,
  type FileEntry,
} from "./file-entry";
import { fetchFile } from "./source-api";

/** Ein geöffnetes Zitat, mit allen aus seiner Antwort. Dazwischen lässt sich blättern. */
export type OpenCitation = {
  /** Schlüssel der Frage im Verlauf. */
  exchange: string;
  number: number;
  citations: Citation[];
};

const NONE: Citation[] = [];

/** Die geöffnete Datei. Ist sie nicht bereit, steht hier, wie es um sie steht. */
export function DocumentPanel({
  file,
  citation,
  back,
  scroller,
  onCitation,
  onClose,
  onRemove,
  onRetry,
}: {
  file: FileEntry;
  /** Ohne Zitat geöffnet zeigt die Datei ihren Anfang und keine Stellen. */
  citation: OpenCitation | undefined;
  back: string;
  scroller: RefObject<HTMLDivElement | null>;
  onCitation: (citation: OpenCitation) => void;
  onClose: () => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const citations = citation?.citations ?? NONE;
  const passages = useMemo(
    () =>
      citations.flatMap((cited, index) =>
        cited.sourceId === file.id ? { ...cited, number: index + 1 } : [],
      ),
    [citations, file.id],
  );
  const [seen, setSeen] = useState<{ file: string; page: number }>();
  // Beim Laden steht schon da, wohin es geht.
  const page =
    seen?.file === file.id
      ? seen.page
      : (passages.find(({ number }) => number === citation?.number)?.page ?? 1);
  const onPage = useCallback(
    (page: number) => setSeen({ file: file.id, page }),
    [file.id],
  );

  const ready = file.state.status === "ready";
  return (
    <>
      <DocumentHeader
        name={displayName(file)}
        format="PDF"
        info={ready ? `Seite ${page} von ${file.pageCount}` : undefined}
        passages={passages.map(({ number }) => number)}
        current={citation?.number}
        back={back}
        onPassage={(number) => {
          if (citation) onCitation({ ...citation, number });
        }}
        onClose={onClose}
      />
      {ready ? (
        <PdfView
          key={file.id}
          fileId={file.id}
          name={displayName(file)}
          load={fetchFile}
          passages={passages}
          current={citation}
          scroller={scroller}
          onPage={onPage}
        />
      ) : (
        <Condition file={file} onRemove={onRemove} onRetry={onRetry} />
      )}
    </>
  );
}

function Condition({
  file,
  onRemove,
  onRetry,
}: {
  file: FileEntry;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const icon = (
    <FileIcon
      format="PDF"
      className={`w-16 ${isBusy(file) ? "animate-busy" : ""}`}
    />
  );
  if (file.state.status !== "failed")
    return (
      <EmptyState heading="h3" icon={icon} title={describe(file)}>
        Das dauert meist weniger als eine Minute.
      </EmptyState>
    );

  const { error } = file.state;
  const { title, help } = PROBLEMS[error];
  return (
    <EmptyState
      heading="h3"
      icon={icon}
      title={title}
      action={
        canRetry(error as SourceError) ? (
          <Button variant="outline" onClick={onRetry}>
            Erneut versuchen
          </Button>
        ) : (
          <Button variant="outline" onClick={onRemove}>
            Datei entfernen
          </Button>
        )
      }
    >
      {help}
    </EmptyState>
  );
}
