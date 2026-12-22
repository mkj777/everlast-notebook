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

const isReady = ({ state }: FileEntry) => state.status === "ready";
const hasSummary = ({ summary }: FileEntry) => summary.status === "ready";

/** Gibt es etwas zu zeigen oder kommt gleich etwas? Ohne Zusammenfassung bleibt der Chat, wie er war. */
export function hasOverview(files: FileEntry[]): boolean {
  const ready = files.filter(isReady);
  return ready.length > 0
    ? ready.some((file) => hasSummary(file) || isSummarizing(file))
    : files.some(isBusy);
}

/**
 * Worum es im Notebook geht, über dem Verlauf. Eine Datei bekommt ihre Zusammenfassung, mehrere bekommen je
 * eine Zeile. Gezeigt wird nur, was die KI auch weiß: bereite Dateien.
 */
export function Overview({ files }: { files: FileEntry[] }) {
  const ready = files.filter(isReady);
  const only = ready.length === 1 ? ready[0]! : undefined;
  const more = ready.length - MAX_LISTED;
  return (
    <section
      aria-label="Überblick"
      className="mx-auto w-full max-w-reading shrink-0"
    >
      {ready.length > 1 ? (
        <ul className="grid grid-cols-1 gap-4">
          {ready.slice(0, MAX_LISTED).map((file) => (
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
