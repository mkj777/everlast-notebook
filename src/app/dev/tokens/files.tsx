import { FileIcon, Plus, Trash } from "./icons";
import type { SourceFile, Workspace } from "./workspace";

export function Files({
  workspace,
  onOpen,
}: {
  workspace: Workspace;
  onOpen: (id: string) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-2 py-2 pr-3 pl-6">
        <h1 className="text-title">Arbeitszeit</h1>
        <button
          type="button"
          onClick={workspace.add}
          className="flex min-h-target items-center gap-2 rounded-control border border-transparent bg-surface-raised pr-4 pl-3 text-label font-medium transition-colors hover:bg-surface-hover"
        >
          <Plus />
          Hinzufügen
        </button>
      </div>
      <ul className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto p-3 pt-0">
        {workspace.files.map((file) => (
          <Tile
            key={file.id}
            file={file}
            open={file.id === workspace.file?.id}
            onOpen={() => onOpen(file.id)}
            onRemove={() => workspace.remove(file.id)}
          />
        ))}
      </ul>
    </>
  );
}

function Tile({
  file: { name, format, info, state },
  open,
  onOpen,
  onRemove,
}: {
  file: SourceFile;
  open: boolean;
  onOpen: () => void;
  onRemove: () => void;
}) {
  return (
    <li className="group relative grid">
      <button
        type="button"
        aria-current={open}
        onClick={onOpen}
        className="grid content-start gap-3 rounded-control border border-transparent bg-surface-raised p-3 text-left -outline-offset-2 transition-colors hover:bg-surface-hover aria-[current=true]:border-accent forced-colors:aria-[current=true]:underline"
      >
        <FileIcon
          format={format}
          className={`w-12 ${state === "busy" ? "animate-busy" : ""}`}
        />
        <span className="grid gap-1">
          <span className="text-label font-medium wrap-anywhere hyphens-auto">
            {name}
          </span>
          <span
            className={`text-caption ${state === "failed" ? "text-danger" : "text-ink-muted"}`}
          >
            {info}
          </span>
        </span>
      </button>
      {/* Bei einem Fehler ist Entfernen der nächste Schritt und deshalb immer zu sehen. */}
      <button
        type="button"
        aria-label={`${name} entfernen`}
        onClick={onRemove}
        className={`absolute top-1 right-1 grid size-target place-items-center rounded-control text-ink-muted -outline-offset-2 transition-[color,opacity] hover:text-ink focus-visible:opacity-100 pointer-coarse:opacity-100 ${state === "failed" ? "" : "opacity-0 group-hover:opacity-100"}`}
      >
        <Trash />
      </button>
    </li>
  );
}
