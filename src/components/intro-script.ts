/** Spielt den Auftakt noch einmal, zum Beispiel auf der Musterseite. */
export const REPLAY = "intro:replay";

/**
 * Steuert den Auftakt. Läuft als Skript im HTML, noch vor dem ersten Bild und ohne auf React
 * zu warten: Sonst wäre kurz die Seite zu sehen, und auf einem langsamen Gerät ließe sich der
 * Auftakt nicht überspringen. Deshalb darf die Funktion nichts von außen benutzen.
 *
 * `data-intro` am `<html>` nennt die Phase: `play` zeichnet, `land` fliegt an den Platz auf der
 * Seite, `skip` und `calm` blenden nur aus. Ohne das Attribut ist der Auftakt unsichtbar.
 */
export function controlIntro(replay: string) {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>("[data-intro-overlay]");
  if (!overlay) return;
  const skips = ["pointerdown", "keydown", "input"];

  const skip = () => {
    if (root.dataset.intro !== "calm") root.dataset.intro = "skip";
  };

  const end = () => {
    delete root.dataset.intro;
    for (const type of skips) removeEventListener(type, skip, true);
  };

  /** Bringt das Zeichen genau dorthin, wo die Seite ihr eigenes zeigt. */
  const land = () => {
    const mark = overlay.querySelector("svg")!.getBoundingClientRect();
    const target = [
      ...document.querySelectorAll<SVGElement>('[data-mark="landing"]'),
    ].find((element) => element.getBoundingClientRect().width > 0);
    if (target) {
      const { left, top, width } = target.getBoundingClientRect();
      const x = left + width / 2 - mark.left - mark.width / 2;
      const y = top + width / 2 - mark.top - mark.height / 2;
      overlay.style.setProperty(
        "--land",
        `translate(${x}px, ${y}px) scale(${width / mark.width})`,
      );
      const style = getComputedStyle(target);
      for (const name of ["--mark-question", "--mark-source"])
        overlay.style.setProperty(name, style.getPropertyValue(name));
    }
    root.dataset.intro = target ? "land" : "skip";
  };

  const play = () => {
    overlay.removeAttribute("style");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.dataset.intro = calm ? "calm" : "play";
    for (const type of skips) addEventListener(type, skip, true);
  };

  let drawn = 0;
  overlay.addEventListener("animationstart", (event) => {
    if (event.animationName === "arrive") drawn = 0;
  });
  overlay.addEventListener("animationend", (event) => {
    const phase = root.dataset.intro;
    const { animationName } = event;
    // Beide Linien müssen angekommen sein.
    if (animationName === "arrive" && ++drawn === 2 && phase === "play") land();
    // Beim Landen ist der Grund schon weg, bevor das Zeichen an seinem Platz ist.
    if (animationName === (phase === "land" ? "land" : "leave")) end();
  });
  addEventListener(replay, play);

  try {
    if (sessionStorage.getItem("intro")) return;
    sessionStorage.setItem("intro", "seen");
  } catch {
    // Ohne Speicher liefe er bei jedem Laden. Dann lieber gar nicht.
    return;
  }
  play();
}
