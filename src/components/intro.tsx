import { controlIntro, REPLAY } from "./intro-script";
import { Strands } from "./strands";

/**
 * Der Auftakt: Einmal pro Browser-Sitzung laufen zwei Linien von den Rändern herein, werden
 * zum Zeichen, und das fliegt an seinen Platz auf der Seite (`<Mark landing />`). Die Seite
 * lädt dahinter schon. Klick, Taste oder Eingabe überspringen ihn.
 */
export function Intro() {
  return (
    <>
      <div
        data-intro-overlay
        aria-hidden
        className="fixed inset-0 z-intro hidden place-items-center overflow-hidden in-data-intro:grid in-data-[intro=land]:pointer-events-none in-data-[intro=skip]:pointer-events-none"
      >
        <div className="absolute inset-0 bg-canvas in-data-[intro=calm]:animate-leave in-data-[intro=calm]:[animation-delay:480ms] in-data-[intro=land]:animate-leave in-data-[intro=skip]:animate-leave in-data-[intro=skip]:[animation-duration:240ms]" />
        <div className="relative size-32 in-data-[intro=calm]:animate-leave in-data-[intro=calm]:[animation-delay:480ms] in-data-[intro=land]:animate-land in-data-[intro=skip]:animate-leave in-data-[intro=skip]:[animation-duration:240ms]">
          <Strands motion="in-data-intro:animate-arrive" />
        </div>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `(${controlIntro.toString()})(${JSON.stringify(REPLAY)})`,
        }}
      />
    </>
  );
}
