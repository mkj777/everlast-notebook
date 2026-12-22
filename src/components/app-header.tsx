import { ViewTransition, type ReactNode } from "react";
import { IconLink, QuietLink } from "./button";
import { ArrowLeft } from "./icons";
import { Mark } from "./mark";

const BACK = "Zurück zu den Notebooks";

/**
 * Die Kopfzeile jeder Ansicht. Links steht, wo man ist und wie man zurückkommt, rechts, was man hinzufügen
 * kann, und ganz außen das Profil. Ohne Anmeldung steht dort stattdessen „Anmelden“.
 */
export function AppHeader({
  home = false,
  back,
  landing = true,
  children,
  actions,
  className = "",
}: {
  /** Oberste Ebene: Das Zeichen steht für sich, statt zurück zu den Notebooks zu führen. */
  home?: boolean;
  /** Ohne Anmeldung gibt es keine Notebooks: Der Pfeil führt zur Startseite und heißt so. */
  back?: string;
  /**
   * Hier landet das Zeichen aus dem Auftakt und nach dem Anmelden. Aus nur auf der Musterseite, dort gibt es
   * mehrere.
   */
  landing?: boolean;
  /** Wo man ist: die Überschrift der Seite, dahinter ihr Menü. */
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const mark = <Mark landing={landing} className="size-8" />;
  return (
    <header
      className={`flex min-h-[3.75rem] shrink-0 items-start px-1 py-2 tablet:gap-2 tablet:px-2 ${className}`}
    >
      {home ? (
        <span className="grid size-target shrink-0 place-items-center">
          {landing ? (
            <ViewTransition name="mark" share="mark" default="none">
              {mark}
            </ViewTransition>
          ) : (
            mark
          )}
        </span>
      ) : back ? (
        <IconLink href="/" label={back}>
          <ArrowLeft />
        </IconLink>
      ) : (
        <>
          <div className="tablet:hidden">
            <IconLink href="/" label={BACK}>
              <ArrowLeft />
            </IconLink>
          </div>
          <div className="flex items-center gap-2 max-tablet:hidden">
            <QuietLink href="/" aria-label={BACK} className="pr-2">
              <span className="grid size-target place-items-center">
                {mark}
              </span>
              Notebooks
            </QuietLink>
            {children && (
              <span aria-hidden className="text-ink-muted">
                /
              </span>
            )}
          </div>
        </>
      )}
      <div className="mr-auto flex min-h-target min-w-0 flex-1 items-center">
        {children}
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-1 tablet:gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}
