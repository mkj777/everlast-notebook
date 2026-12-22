"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import {
  useRef,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import { Button, IconButton } from "./button";
import { IconText } from "./icon-text";
import { TriangleAlert, X } from "./icons";

const BACKDROP =
  // iOS 26: Nur `absolute` deckt auch die Fläche hinter den Leisten von Safari ab.
  "fixed inset-0 z-dialog min-h-dvh bg-overlay transition-opacity duration-move data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:ease-exit supports-[-webkit-touch-callout:none]:absolute";

// Passt der Inhalt nicht auf den Bildschirm, scrollt der Dialog als Ganzes.
const VIEWPORT = "fixed inset-0 z-dialog grid overflow-y-auto p-4";

const POPUP =
  "relative m-auto w-full max-w-dialog rounded-panel border border-transparent bg-surface p-8 shadow-popup transition-[opacity,translate] duration-move data-starting-style:translate-y-2 data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:ease-exit";

type DialogProps = {
  title: string;
  description?: string;
  /** Öffnet den Dialog. Ohne `trigger` steuern ihn `open` und `onOpenChange`. */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
};

/** Der Fokus geht ins erste Feld und beim Schließen zurück zum Auslöser. */
export function Dialog({
  title,
  description,
  trigger,
  open,
  onOpenChange,
  children,
}: DialogProps) {
  return (
    <BaseDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className={BACKDROP} />
        <BaseDialog.Viewport className={VIEWPORT}>
          <BaseDialog.Popup className={POPUP}>
            <BaseDialog.Title className="pr-8 text-title">
              {title}
            </BaseDialog.Title>
            {description && (
              <BaseDialog.Description className="mt-2 text-label text-pretty text-ink-muted">
                {description}
              </BaseDialog.Description>
            )}
            <div className="mt-6">{children}</div>
            {/* Steht zuletzt, damit der erste Fokus dem Inhalt gehört. */}
            <BaseDialog.Close
              render={
                <IconButton
                  label="Schließen"
                  className="absolute top-4 right-4"
                >
                  <X />
                </IconButton>
              }
            />
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

/** Schließt den Dialog, in dem er steht. */
export function DialogClose(props: ComponentProps<typeof Button>) {
  return <BaseDialog.Close render={<Button {...props} />} />;
}

/** Die Buttons am Ende eines Dialogs, der wichtigste zuletzt. Auf dem Handy füllen sie die Breite. */
export function DialogActions({ children }: { children: ReactNode }) {
  return (
    <div className="mt-8 flex flex-wrap justify-end gap-2 *:grow tablet:*:grow-0">
      {children}
    </div>
  );
}

/**
 * Fragt vor dem Löschen nach. Der Fokus liegt zuerst auf „Abbrechen“. Der Dialog bleibt
 * offen, bis der Aufrufer ihn nach Erfolg schließt, damit ein Fehler hier stehen kann.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  action,
  onConfirm,
  busy = false,
  error,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Was verloren geht. */
  description: string;
  /** Beschriftung des Buttons, zum Beispiel „Datei entfernen“. */
  action: string;
  onConfirm: () => void;
  /** Das Löschen läuft. So lange lässt sich der Dialog nicht schließen. */
  busy?: boolean;
  error?: string;
  /** Wohin der Fokus geht, wenn es den Auslöser danach nicht mehr gibt. */
  finalFocus?: AlertDialog.Popup.Props["finalFocus"];
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={BACKDROP} />
        <AlertDialog.Viewport className={VIEWPORT}>
          <AlertDialog.Popup
            initialFocus={cancel}
            finalFocus={finalFocus}
            className={POPUP}
          >
            <AlertDialog.Title className="text-title wrap-anywhere">
              {title}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-label text-pretty text-ink-muted">
              {description}
            </AlertDialog.Description>
            {error && (
              <p role="alert" className="mt-4 text-label text-danger">
                <IconText icon={TriangleAlert}>{error}</IconText>
              </p>
            )}
            <DialogActions>
              <AlertDialog.Close
                render={
                  <Button ref={cancel} disabled={busy}>
                    Abbrechen
                  </Button>
                }
              />
              <Button variant="danger" busy={busy} onClick={onConfirm}>
                {action}
              </Button>
            </DialogActions>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
