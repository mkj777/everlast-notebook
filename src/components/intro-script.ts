/** Hier merkt sich der Abmelden-Button, wann seine Animation begonnen hat. */
export const FAREWELL = "farewell";

/** Spielt den Auftakt noch einmal, zum Beispiel auf der Musterseite. */
export const REPLAY = "intro:replay";

/**
 * Steuert den Auftakt. Läuft als Skript im HTML, noch vor dem ersten Bild und ohne auf React
 * zu warten: Sonst wäre kurz die Seite zu sehen, und auf einem langsamen Gerät ließe sich der
 * Auftakt nicht überspringen. Deshalb darf die Funktion nichts von außen benutzen.
 *
 * `data-intro` am `<html>` nennt die Phase: `play` zeichnet, `land` fliegt an den Platz auf der
 * Seite, `skip` und `calm` blenden nur aus, `part` beendet das Abmelden. Ohne das Attribut ist
 * alles unsichtbar.
 */
export function controlIntro(replay: string, farewell: string) {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>("[data-intro-overlay]");
  if (!overlay) return;
  const skips = ["pointerdown", "keydown", "input"];

  // Danach ist die Seite schon zu sehen und bedienbar, da gibt es nichts mehr zu überspringen.
  const skip = () => {
    const phase = root.dataset.intro;
    if (phase === "play" || phase === "calm") root.dataset.intro = "skip";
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
    ].find((element) => {
      const { top, bottom, width } = element.getBoundingClientRect();
      return width > 0 && bottom > 0 && top < innerHeight;
    });
    if (target) {
      const { left, top, width, height } = target.getBoundingClientRect();
      const x = left + width / 2 - mark.left - mark.width / 2;
      const y = top + height / 2 - mark.top - mark.height / 2;
      // Ist die Box nicht quadratisch, sitzt das Zeichen mittig in der kürzeren Seite.
      const size = Math.min(width, height);
      overlay.style.setProperty(
        "--land",
        `translate(${x}px, ${y}px) scale(${size / mark.width})`,
      );
      const style = getComputedStyle(target);
      for (const name of ["--mark-question", "--mark-source"])
        overlay.style.setProperty(name, style.getPropertyValue(name));
    }
    root.dataset.intro = target ? "land" : "skip";
  };

  const play = () => {
    overlay.removeAttribute("style");
    drawn = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.dataset.intro = calm ? "calm" : "play";
    for (const type of skips) addEventListener(type, skip, true);
  };

  // Zählt die Linien, die angekommen sind.
  let drawn = 0;
  overlay.addEventListener("animationend", (event) => {
    const phase = root.dataset.intro;
    const { animationName } = event;
    if (animationName === "arrive" && ++drawn === 2 && phase === "play") land();
    if (animationName === "part" && ++drawn === 2) end();
    // Der Grund ist schon weg, bevor das Zeichen gelandet oder die Linien draußen sind.
    if (animationName === "land") end();
    if (animationName === "leave" && (phase === "skip" || phase === "calm"))
      end();
  });
  addEventListener(replay, play);

  try {
    const elapsed = Date.now() - Number(sessionStorage.getItem(farewell));
    sessionStorage.removeItem(farewell);
    // Danach wären die Linien schon draußen, siehe --animate-part.
    if (elapsed < 700) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      overlay.style.setProperty("--elapsed", `${elapsed}ms`);
      root.dataset.intro = "part";
      return;
    }
    if (sessionStorage.getItem("intro")) return;
    sessionStorage.setItem("intro", "seen");
  } catch {
    // Ohne Speicher liefe er bei jedem Laden. Dann lieber gar nicht.
    return;
  }
  play();
}
