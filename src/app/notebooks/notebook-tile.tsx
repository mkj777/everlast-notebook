import Link from "next/link";
import { useRef, useState } from "react";
import { IconText } from "@/components/icon-text";
import { FileText, MessageCircle } from "@/components/icons";
import { Mark } from "@/components/mark";
import type { NotebookSummary } from "@/modules/notebooks/domain/notebook";
import { CoverSheet } from "./cover-sheet";
import { dayLabel } from "./day-label";
import { NotebookMenu } from "./notebook-menu";
import { TitleField } from "./title-field";

/** Ändert sich hier ein Maß, ändert es sich auch in `NotebooksSkeleton`. */
const TILE = "relative overflow-hidden rounded-panel bg-surface";

/**
 * Ein Notebook in der Übersicht. Das zuletzt benutzte (`latest`) ist größer und zeigt die letzte Frage. Der
 * Link liegt über der ganzen Kachel, heißt für Screenreader aber nur wie das Notebook.
 */
export function NotebookTile({
  notebook,
  latest,
  now,
  onDelete,
}: {
  notebook: NotebookSummary;
  latest: boolean;
  now: Date;
  onDelete: (menuButton: HTMLButtonElement | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { id, title, sourceCount, usedAt, lastQuestion, covers } = notebook;

  const heading = editing ? (
    // Über dem Link, sonst öffnete ein Klick ins Feld das Notebook.
    <div className="relative">
      <TitleField
        notebook={notebook}
        onDone={({ byKeyboard }) => {
          setEditing(false);
          if (byKeyboard) menuButton.current?.focus();
        }}
      />
    </div>
  ) : (
    <h2
      className={`shrink-0 wrap-anywhere hyphens-auto ${latest ? "line-clamp-3 text-title tablet:line-clamp-4 tablet:text-display" : "line-clamp-2 text-label font-medium tablet:text-title"}`}
    >
      <Link
        href={`/notebooks/${id}`}
        className="outline-none after:absolute after:inset-0 after:rounded-panel focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
      >
        {title}
      </Link>
    </h2>
  );

  const footer = (
    <div className="flex min-h-target items-center gap-3 text-caption text-ink-muted">
      <span className="tabular-nums">
        <IconText icon={FileText} small>
          {sourceCount}
          <span className="sr-only">
            {sourceCount === 1 ? " Datei" : " Dateien"}
          </span>
        </IconText>
      </span>
      <span className="min-w-0 flex-1 truncate">
        <span className="sr-only">Zuletzt benutzt: </span>
        {dayLabel(usedAt, now)}
      </span>
      <div className="relative -mr-3">
        <NotebookMenu
          title={title}
          button={menuButton}
          onRename={() => setEditing(true)}
          onDelete={() => onDelete(menuButton.current)}
        />
      </div>
    </div>
  );

  const empty = (
    <span className="grid flex-1 place-items-center self-stretch">
      <Mark tone="quiet" className="size-16" />
    </span>
  );

  if (latest)
    return (
      <li
        className={`${TILE} col-span-2 flex h-[13rem] gap-4 px-4 transition-colors hover:bg-surface-raised tablet:h-[21rem] tablet:gap-8 tablet:px-6`}
      >
        <div className="flex w-[8rem] shrink-0 items-start overflow-hidden pt-4 tablet:w-[15rem] tablet:pt-6">
          {covers[0] ? (
            <CoverSheet
              key={covers[0].sourceId}
              cover={covers[0]}
              className="w-full"
            />
          ) : (
            empty
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 pt-4 pb-2 tablet:pt-6 tablet:pb-3">
          {heading}
          {lastQuestion && (
            <div className="text-label text-ink-muted">
              <IconText icon={MessageCircle}>
                <span className="sr-only">Letzte Frage: </span>
                <span className="line-clamp-2">{lastQuestion}</span>
              </IconText>
            </div>
          )}
          <div className="mt-auto">{footer}</div>
        </div>
      </li>
    );

  return (
    <li
      className={`${TILE} flex h-[14rem] flex-col px-4 transition-colors hover:bg-surface-raised tablet:h-[21rem] tablet:px-6`}
    >
      <div className="-mr-4 flex min-h-0 flex-1 items-start gap-2 overflow-hidden pt-4 tablet:-mr-6 tablet:pt-6">
        {covers.length > 0
          ? covers.map((cover) => (
              <CoverSheet
                key={cover.sourceId}
                cover={cover}
                className="w-24 tablet:w-[11rem]"
              />
            ))
          : empty}
      </div>
      <div className="pt-3 pb-1 tablet:pb-2">
        {heading}
        {footer}
      </div>
    </li>
  );
}
