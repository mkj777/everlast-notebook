import { controlIntro, FAREWELL, REPLAY } from "./intro-script";
import { Strands } from "./strands";

/**
 * Der Auftakt: Einmal pro Sitzung eines Tabs laufen zwei Linien von den Rändern herein, werden
 * zum Zeichen, und das fliegt an seinen Platz auf der Seite (`<Mark landing />`). Die Seite
 * lädt dahinter schon. Klick, Taste oder Eingabe überspringen ihn.
 *
 * Nach dem Abmelden zeigt dieselbe Fläche, wie die Linien den Rest ihres Weges hinauslaufen.
 */
export function Intro({ nonce }: { nonce?: string }) {
  return (
    <>
      <div
        data-intro-overlay
        aria-hidden
        // Das Skript setzt hier Werte, bevor React übernimmt.
        suppressHydrationWarning
        className="fixed inset-0 z-intro hidden place-items-center overflow-hidden in-data-intro:grid in-data-[intro=calm]:pointer-events-none in-data-[intro=land]:pointer-events-none in-data-[intro=part]:pointer-events-none in-data-[intro=skip]:pointer-events-none"
      >
        <div className="absolute inset-0 bg-canvas in-data-[intro=calm]:animate-leave in-data-[intro=calm]:[animation-delay:480ms] in-data-[intro=land]:animate-leave in-data-[intro=part]:animate-leave in-data-[intro=skip]:animate-leave in-data-[intro=skip]:[animation-duration:240ms]" />
        <div className="relative size-[10rem] in-data-[intro=calm]:animate-leave in-data-[intro=calm]:[animation-delay:480ms] in-data-[intro=land]:animate-land in-data-[intro=skip]:animate-leave in-data-[intro=skip]:[animation-duration:240ms]">
          <Strands motion="in-data-[intro=land]:animate-arrive in-data-[intro=part]:animate-part in-data-[intro=play]:animate-arrive in-data-[intro=skip]:animate-arrive" />
        </div>
      </div>
      <script
        nonce={nonce}
        // Der Browser versteckt den Nonce im DOM, React fände dort einen anderen Wert.
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `(${controlIntro.toString()})(${JSON.stringify(REPLAY)}, ${JSON.stringify(FAREWELL)})`,
        }}
      />
    </>
  );
}
