import { IconButton } from "./button";
import { FileIcon, type Format } from "./file-icon";
import { IconText } from "./icon-text";
import { Trash2, TriangleAlert } from "./icons";

/** Eine Datei als Kachel, Eintrag einer `<ul>`. Die ganze Kachel öffnet sie. */
export function FileTile({
  name,
  format,
  info,
  state,
  open,
  onOpen,
  onRemove,
}: {
  /** Ohne Endung, das Format steht auf dem Icon. */
  name: string;
  format: Format;
  /** Umfang, oder was gerade mit der Datei los ist. */
  info: string;
  /** Lädt hoch oder wird verarbeitet, oder ist gescheitert. Ohne Angabe: bereit. */
  state?: "busy" | "failed";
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
            {/* Zu sehen ist das Format auf dem Icon. */}
            {!state && <span className="sr-only">{format}, </span>}
            {state === "failed" ? (
              <IconText icon={TriangleAlert} small>
                {info}
              </IconText>
            ) : (
              info
            )}
          </span>
        </span>
      </button>
      {/* Bei einem Fehler ist Entfernen der nächste Schritt und deshalb immer zu sehen. */}
      <div
        className={`absolute top-1 right-1 transition-opacity focus-within:opacity-100 pointer-coarse:opacity-100 ${state === "failed" ? "" : "opacity-0 group-hover:opacity-100"}`}
      >
        <IconButton
          label={`${name} entfernen`}
          variant="bare"
          onClick={onRemove}
        >
          <Trash2 />
        </IconButton>
      </div>
    </li>
  );
}
