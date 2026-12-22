"use client";

import { Toast } from "@base-ui/react/toast";
import { IconButton } from "./button";
import { Close } from "./icons";

const manager = Toast.createToastManager();

/** Bestätigt eine Aktion, zum Beispiel „Datei entfernt“. Fehler stehen dort, wo sie auftraten. */
export function showToast(message: string) {
  manager.add({ title: message });
}

/** Steht einmal im Layout und zeigt, was `showToast` meldet. F6 führt mit der Tastatur hin. */
export function Toaster() {
  return (
    <Toast.Provider toastManager={manager}>
      <Toast.Portal>
        {/* Der Abstand nach unten lässt das Eingabefeld im Chat frei. */}
        <Toast.Viewport
          aria-label="Meldungen"
          className="fixed inset-x-4 bottom-[calc(var(--spacing-24)+env(safe-area-inset-bottom))] z-toast mx-auto flex max-w-popover flex-col gap-2 tablet:right-6 tablet:left-auto tablet:w-full"
        >
          <Toasts />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function Toasts() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      className="translate-x-(--toast-swipe-movement-x) translate-y-(--toast-swipe-movement-y) rounded-control border border-transparent bg-surface-raised shadow-popup transition-[opacity,translate] duration-move data-ending-style:opacity-0 data-ending-style:ease-exit data-limited:hidden data-starting-style:translate-y-2 data-starting-style:opacity-0 data-swiping:transition-none"
    >
      <Toast.Content className="flex items-center gap-2 p-1 pl-4">
        <Toast.Title className="flex-1 py-2 text-label font-medium wrap-anywhere" />
        <Toast.Close
          render={
            <IconButton label="Meldung schließen" variant="bare" inToast>
              <Close />
            </IconButton>
          }
        />
      </Toast.Content>
    </Toast.Root>
  ));
}
