import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { FileTile } from "@/components/file-tile";
import { MAX_FILES } from "@/modules/sources/domain/limits";
import { describe, displayName, isBusy, type FileEntry } from "./file-entry";

/** Die Dateien liegen als Kacheln direkt auf dem Grund, ohne einen Bereich darum. */
export function FilesPanel({
  files,
  openId,
  full,
  firstAdd,
  add,
  onOpen,
  onRemove,
}: {
  files: FileEntry[];
  openId: string | undefined;
  /** Es passt keine Datei mehr hinein. */
  full: boolean;
  /** Der Button im Leerzustand. */
  firstAdd: ReactNode;
  /** Steht unter den Kacheln, solange noch etwas hineinpasst. */
  add: ReactNode;
  onOpen: (file: FileEntry) => void;
  onRemove: (file: FileEntry) => void;
}) {
  return (
    <>
      {files.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-panel bg-surface">
          <EmptyState
            icon={<FileIcon format="PDF" className="w-16" />}
            title="Füge deine erste Datei hinzu"
            action={firstAdd}
          >
            Wähle PDFs aus
            <span className="pointer-coarse:hidden">
              {" "}
              oder zieh sie hierher
            </span>
            .
          </EmptyState>
        </div>
      ) : (
        <div className="flex min-h-0 flex-col gap-2">
          <ul className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto overscroll-contain">
            {files.map((file) => (
              <FileTile
                key={file.id}
                name={displayName(file)}
                format="PDF"
                info={describe(file)}
                state={
                  isBusy(file)
                    ? "busy"
                    : file.state.status === "failed"
                      ? "failed"
                      : undefined
                }
                open={file.id === openId}
                onOpen={() => onOpen(file)}
                onRemove={() => onRemove(file)}
              />
            ))}
          </ul>
          {full ? (
            <p className="shrink-0 p-3 text-center text-caption text-balance text-ink-muted">
              Mehr als {MAX_FILES} Dateien passen nicht hinein. Entferne eine,
              um Platz zu schaffen.
            </p>
          ) : (
            add
          )}
        </div>
      )}
      {/* Kacheln ändern sich still. Ein Screenreader erfährt hier, was fertig oder gescheitert ist. */}
      <div role="status" className="sr-only">
        {files
          .filter((file) => !isBusy(file))
          .map((file) => (
            <p key={file.id}>
              {displayName(file)}: {describe(file)}
            </p>
          ))}
      </div>
    </>
  );
}
