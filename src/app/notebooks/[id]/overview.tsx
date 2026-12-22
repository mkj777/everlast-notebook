import { useState, type ReactNode } from "react";
import { SummarySkeleton, TopicSkeleton } from "@/components/skeleton";
import {
  displayName,
  isBusy,
  isSummarizing,
  type FileEntry,
} from "./file-entry";

/** Mehr Dateien nennt der Überblick nicht einzeln. Sie liegen ja daneben. */
const MAX_LISTED = 5;

const hasSummary = ({ summary }: FileEntry) => summary.status === "ready";

/**
 * Bereite Dateien, denn nur die kennt die KI. Gibt es noch keine, kann auch niemand fragen. Dann zählt, was
 * schon zusammengefasst ist: Der Import eines langen PDFs dauert viel länger.
 */
function describable(files: FileEntry[]): FileEntry[] {
  const ready = files.filter(({ state }) => state.status === "ready");
  return ready.length > 0
    ? ready
    : files.filter((file) => isBusy(file) && hasSummary(file));
}

/** Gibt es etwas zu zeigen oder kommt gleich etwas? Ohne Zusammenfassung bleibt der Chat, wie er war. */
export function hasOverview(files: FileEntry[]): boolean {
  const known = describable(files);
  return known.length > 0
    ? known.some((file) => hasSummary(file) || isSummarizing(file))
    : files.some(isBusy);
}

/**
 * Worum es im Notebook geht, über dem Verlauf. Eine Datei bekommt ihre Zusammenfassung, mehrere bekommen je
 * eine Zeile.
 */
export function Overview({ files }: { files: FileEntry[] }) {
  const known = describable(files);
  const only = known.length === 1 ? known[0]! : undefined;
  const more = known.length - MAX_LISTED;
  return (
    <section
      aria-label="Überblick"
      className="mx-auto w-full max-w-reading shrink-0"
    >
      {known.length > 1 ? (
        <ul className="grid grid-cols-1 gap-4">
          {known.slice(0, MAX_LISTED).map((file) => (
            <li key={file.id} className="text-label wrap-anywhere">
              <p className="font-medium">{displayName(file)}</p>
              <Late loading={isSummarizing(file)} skeleton={<TopicSkeleton />}>
                {file.summary.status === "ready" && (
                  <p className="text-ink-muted">{file.summary.topic}</p>
                )}
              </Late>
            </li>
          ))}
          {more > 0 && (
            <li className="text-label text-ink-muted">
              und {more} weitere {more === 1 ? "Datei" : "Dateien"}
            </li>
          )}
        </ul>
      ) : (
        <Late
          loading={!only || isSummarizing(only)}
          skeleton={<SummarySkeleton />}
        >
          {only?.summary.status === "ready" && (
            <p className="text-pretty wrap-anywhere">{only.summary.text}</p>
          )}
        </Late>
      )}
    </section>
  );
}

/** Blendet nur ein, worauf jemand gewartet hat. Beim Öffnen steht alles gleich da. */
function Late({
  loading,
  skeleton,
  children,
}: {
  loading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  const [waited, setWaited] = useState(loading);
  if (loading && !waited) setWaited(true);
  if (loading) return skeleton;
  return <div className={waited ? "animate-appear" : ""}>{children}</div>;
}
