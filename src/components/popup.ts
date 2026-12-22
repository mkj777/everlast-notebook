/** Fläche und Bewegung von allem, was neben seinem Auslöser aufklappt. */
export const POPUP =
  "max-w-popover origin-(--transform-origin) rounded-control border border-transparent bg-surface-raised text-label shadow-popup transition-[opacity,scale] data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:ease-exit data-instant:transition-none";

/** Abstand zum Auslöser und zum Rand des Bildschirms. */
export const POSITION = {
  sideOffset: 8,
  collisionPadding: 8,
  className: "z-popup",
};
