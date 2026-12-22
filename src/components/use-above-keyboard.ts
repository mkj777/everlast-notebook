import { useEffect, useRef } from "react";

/** Darunter ist es keine Tastatur, sondern eine Leiste des Browsers. */
const MIN_KEYBOARD_PX = 120;

/**
 * Hält ein bildschirmhohes Element über der Tastatur. Auf iOS liegt sie über der Seite: `dvh` bleibt gleich,
 * und Safari schiebt die Seite hoch, bis das Feld zu sehen ist. Kopf und Verlauf wären dann oben aus dem Bild.
 * Hier bekommt das Element genau den Ausschnitt, der noch zu sehen ist. Android macht das selbst, siehe
 * `interactiveWidget` in layout.tsx.
 */
export function useAboveKeyboard() {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const fit = () => {
      const style = element.current?.style;
      // Vergrößert mit zwei Fingern ist der Ausschnitt auch kleiner. Dann bleibt alles, wie es ist.
      if (!style || view.scale > 1.01) return;
      const covered =
        document.documentElement.clientHeight - view.height > MIN_KEYBOARD_PX;
      style.height = covered ? `${view.height}px` : "";
      style.translate = covered ? `0 ${Math.max(0, view.pageTop)}px` : "";
    };
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, []);
  return element;
}
