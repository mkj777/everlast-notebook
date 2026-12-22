import { ArrowLeft } from "lucide-react";
import { useRef, type ReactNode, type Ref } from "react";
import { Button, ButtonLink } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { FileTile } from "@/components/file-tile";
import { Plus } from "@/components/icons";
import { describe, displayName, isBusy, type FileEntry } from "./file-entry";

export function FilesPanel({
  title,
  menu,
  editingTitle,
  files,
  openId,
  addButton,
  onAdd,
  onOpen,
  onRemove,
  profile,
}: {
  /** Überschrift oder das Feld, in dem man sie ändert. */
  title: ReactNode;
  menu: ReactNode;
  /** Das Feld braucht die ganze Breite. */
  editingTitle: boolean;
  files: FileEntry[];
  openId: string | undefined;
  addButton: Ref<HTMLButtonElement>;
  onAdd: (files: File[]) => void;
  onOpen: (file: FileEntry) => void;
  onRemove: (file: FileEntry) => void;
  /** Sitzt unten links und bleibt stehen, wenn die Kacheln scrollen. */
  profile: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const empty = files.length === 0;
  const add = (
    <Button
      ref={addButton}
      variant={empty ? "primary" : "standard"}
      icon={<Plus />}
      onClick={() => input.current?.click()}
    >
      Hinzufügen
    </Button>
  );

  return (
    <>
      <div className="flex min-h-[3.75rem] items-center justify-between gap-2 py-2 pr-3 pl-3">
        <ButtonLink
          href="/"
          variant="quiet"
          icon={<ArrowLeft aria-hidden className="size-icon" />}
        >
          Notebooks
        </ButtonLink>
        {menu}
      </div>
      <div className="flex items-center justify-between gap-2 pr-3 pb-4 pl-3">
        <div className="min-w-0 flex-1">{title}</div>
        {!empty && !editingTitle && add}
      </div>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={({ currentTarget }) => {
          onAdd([...(currentTarget.files ?? [])]);
          // Sonst löst dieselbe Datei beim nächsten Mal nichts aus.
          currentTarget.value = "";
        }}
      />
      {empty ? (
        <EmptyState
          icon={<FileIcon format="PDF" className="w-12" />}
          title="Füge deine erste Datei hinzu"
          action={add}
        >
          Wähle PDFs aus
          <span className="pointer-coarse:hidden"> oder zieh sie hierher</span>.
        </EmptyState>
      ) : (
        <ul className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto overscroll-contain p-3 pt-0 short:shrink-0 short:overflow-visible">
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
      )}
      <div className="mt-auto flex p-3">{profile}</div>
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
