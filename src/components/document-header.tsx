import { IconButton } from "./button";
import { FileIcon, type Format } from "./file-icon";
import { ChevronDown, ChevronUp, Close } from "./icons";

/** Kopf des geöffneten Dokuments: Name, wo man gerade ist, Blättern zwischen den Stellen, Schließen. */
export function DocumentHeader({
  name,
  format,
  info,
  passages = [],
  current,
  back,
  onPassage,
  onClose,
}: {
  name: string;
  format: Format;
  /** Steht klein unter dem Namen, etwa die Seite. */
  info?: string;
  /** Ziffern der Stellen in dieser Datei. */
  passages?: number[];
  current?: number;
  /** Wohin Schließen auf dem Handy führt, wo das Dokument den Bildschirm füllt. */
  back: string;
  onPassage?: (number: number) => void;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center gap-1 py-2 pr-16 pl-4 tablet:pl-6 desktop:gap-2">
      {/* Neben den Pfeilen ist es schmal. Name und Seite sind dann wichtiger als das Icon. */}
      <FileIcon
        format={format}
        className={`mr-1 w-6 shrink-0 desktop:mr-0 ${passages.length > 1 ? "max-desktop:hidden" : ""}`}
      />
      <div className="mr-auto grid min-w-0">
        <h2 className="truncate text-label font-medium">{name}</h2>
        {info && (
          <p className="truncate text-caption text-ink-muted tabular-nums">
            {info}
          </p>
        )}
      </div>
      {passages.length > 0 && onPassage && (
        <Steps numbers={passages} current={current} onStep={onPassage} />
      )}
      <div className="tablet:hidden">
        <IconButton label={back} onClick={onClose}>
          <Close />
        </IconButton>
      </div>
      <div className="max-tablet:hidden">
        <IconButton label="Dokument schließen" onClick={onClose}>
          <Close />
        </IconButton>
      </div>
    </div>
  );
}

/** Zur vorigen und nächsten Stelle, am Ende geht es von vorn los. */
function Steps({
  numbers,
  current,
  onStep,
}: {
  numbers: number[];
  current?: number;
  onStep: (number: number) => void;
}) {
  const index = numbers.findIndex((number) => number === current);
  // Eine einzige Stelle, und sie ist schon offen: Es gibt nichts zu blättern.
  if (numbers.length === 1 && index === 0) return null;
  const go = (next: number) => onStep(numbers.at(next % numbers.length)!);
  return (
    <div className="flex shrink-0 items-center">
      <span className="mr-1 text-caption whitespace-nowrap text-ink-muted tabular-nums">
        {index < 0 ? (
          `${numbers.length} ${numbers.length === 1 ? "Stelle" : "Stellen"}`
        ) : (
          <>
            <span className="sr-only desktop:not-sr-only">Stelle </span>
            {index + 1} von {numbers.length}
          </>
        )}
      </span>
      <IconButton
        label="Vorige Stelle"
        onClick={() => go(index < 0 ? -1 : index - 1)}
      >
        <ChevronUp />
      </IconButton>
      <IconButton label="Nächste Stelle" onClick={() => go(index + 1)}>
        <ChevronDown />
      </IconButton>
    </div>
  );
}
