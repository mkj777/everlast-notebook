import { Button, IconButton } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { FileIcon } from "@/components/file-icon";
import { Close } from "@/components/icons";
import { canRetry, type SourceError } from "@/modules/sources/domain/source";
import {
  describe,
  displayName,
  isBusy,
  PROBLEMS,
  type FileEntry,
} from "./file-entry";

/** Die geöffnete Datei. Bis zum Viewer (#9) steht hier, wie es um sie steht. */
export function DocumentPanel({
  file,
  onClose,
  onRemove,
  onRetry,
}: {
  file: FileEntry;
  onClose: () => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-2 py-2 pr-16 pl-4 tablet:pl-6">
        <FileIcon format="PDF" className="w-6" />
        <h2 className="mr-auto truncate text-label font-medium">
          {displayName(file)}
        </h2>
        <IconButton label="Dokument schließen" onClick={onClose}>
          <Close />
        </IconButton>
      </div>
      <Condition file={file} onRemove={onRemove} onRetry={onRetry} />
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
        {isBusy(file)
          ? "Das dauert meist weniger als eine Minute."
          : "Die Datei ist bereit. Ansehen kannst du sie hier bald."}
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
