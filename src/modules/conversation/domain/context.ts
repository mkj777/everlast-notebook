import type { Exchange } from "./exchange";
import { storable } from "./question";

/** So viele Fragen reicht der Kontext zurück. */
export const CONTEXT_EXCHANGES = 5;
/** So viel geht von einer langen Antwort mit. Worum es ging, steht am Anfang. */
export const CONTEXT_ANSWER_LENGTH = 2000;

export type Turn =
  | { role: "user"; text: string }
  /** `null`: In den Quellen steht nichts dazu. */
  | { role: "assistant"; text: string | null };

/**
 * Was das Modell vom bisherigen Verlauf sieht, damit es Bezüge wie „dort“ auflösen kann. Mit beiden Grenzen
 * sind es höchstens 15.000 Zeichen.
 *
 * Stützt sich eine Antwort auf eine Quelle, die nicht mehr bereit ist, geht nur ihre Frage mit. Sonst könnte
 * das Modell den alten Text wiederholen, obwohl ihn niemand mehr nachlesen kann. Fragen, deren Antwort
 * scheiterte oder fehlt, bleiben weg: Ob in den Quellen etwas dazu steht, weiß niemand.
 */
export function contextOf(
  earlier: Exchange[],
  readySources: ReadonlySet<string>,
): Turn[] {
  return earlier
    .flatMap(({ question, answer }): [Turn, Turn][] => {
      if (!answer || answer.kind === "error") return [];
      const usable =
        answer.kind === "answer" &&
        answer.citations.every(({ sourceId }) => readySources.has(sourceId));
      const text = usable
        ? storable(answer.text.slice(0, CONTEXT_ANSWER_LENGTH))
        : null;
      return [
        [
          { role: "user", text: question },
          { role: "assistant", text },
        ],
      ];
    })
    .slice(-CONTEXT_EXCHANGES)
    .flat();
}

/**
 * Womit gesucht wird: die Frage, dazu dieselbe Frage mit der davor. „Und Tom?“ allein findet nichts, und eine
 * Frage zu einem neuen Thema soll nicht am alten hängen. Deshalb zählen beide.
 */
export function searchTextsOf(turns: Turn[]): string[] {
  const questions = turns.flatMap(({ role, text }) =>
    role === "user" && text ? [text] : [],
  );
  const [before, question] = questions.slice(-2);
  return question ? [question, `${before}\n${question}`] : [before ?? ""];
}
