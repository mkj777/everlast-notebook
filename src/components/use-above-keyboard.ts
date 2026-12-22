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
    // Im Cleanup eines versteckten `<Activity>` ist `element.current` schon leer.
    const style = element.current?.style;
    if (!view || !style) return;
    const fit = () => {
      // Vergrößert mit zwei Fingern ist der Ausschnitt auch kleiner. Dann bleibt alles, wie es ist.
      if (view.scale > 1.01) return;
      const covered =
        document.documentElement.clientHeight - view.height > MIN_KEYBOARD_PX;
      style.height = covered ? `${view.height}px` : "";
      style.translate = covered ? `0 ${Math.max(0, view.pageTop)}px` : "";
    };
    // Die Tastatur kann schon offen sein, wenn das Element wieder sichtbar wird.
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
      // Ob die Tastatur noch zugeht, erfährt hier niemand mehr.
      style.height = "";
      style.translate = "";
    };
  }, []);
  return element;
}
