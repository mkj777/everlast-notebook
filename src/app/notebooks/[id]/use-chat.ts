import { useEffect, useRef, useState } from "react";
import type { AskRefusal } from "@/modules/conversation/application/ask-question";
import type { Exchange } from "@/modules/conversation/domain/exchange";
import { ask, clearExchanges, fetchExchanges } from "./message-api";

const POLL_MS = 2_000;

export type ChatRefusal =
  | AskRefusal
  /** Der Server war nicht zu erreichen oder hat unerwartet geantwortet. */
  | "not_sent";

/** Eine Frage im Verlauf, auch wenn der Server sie nicht kennt oder abgelehnt hat. */
export type ChatEntry = Omit<Exchange, "id"> & {
  key: string;
  /** Fehlt, solange die Frage nur hier steht. Beim Neuladen ist sie dann weg. */
  id?: number;
  /** Warum der Server die Frage nicht angenommen hat. */
  refusal?: ChatRefusal;
};

export const isPending = ({ answer, refusal }: ChatEntry) =>
  answer === null && !refusal;

/** Der Verlauf eines Notebooks: fragen, auf Antworten warten und wiederholen. */
export function useChat(notebookId: string, initial: Exchange[]) {
  const [entries, setEntries] = useState<ChatEntry[]>(() =>
    initial.map((exchange) => ({ ...exchange, key: String(exchange.id) })),
  );
  /**
   * Eine Anfrage aus diesem Tab läuft. Das Ref sperrt schon vor dem nächsten Rendern. Es hält den Schlüssel
   * der Frage, damit eine Anfrage merkt, dass der Verlauf inzwischen geleert wurde.
   */
  const [sending, setSending] = useState(false);
  const running = useRef<string>(undefined);

  const change = (key: string, update: Partial<ChatEntry>) =>
    setEntries((all) =>
      all.map((entry) => (entry.key === key ? { ...entry, ...update } : entry)),
    );

  // Nach dem Neuladen, oder wenn die Frage aus einem anderen Tab kommt.
  const polling = !sending && entries.some(isPending);
  useEffect(() => {
    if (!polling) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const latest = await fetchExchanges(notebookId).catch(() => null);
      if (stopped) return;
      if (latest) setEntries((all) => merge(all, latest));
      timer = setTimeout(poll, POLL_MS);
    };
    timer = setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [polling, notebookId]);

  /** Fragt den Server, was aus der Frage geworden ist. `false`, wenn er sie nicht kennt. */
  async function recover(entry: ChatEntry, seen: ReadonlySet<number>) {
    const latest = await fetchExchanges(notebookId).catch(() => null);
    if (running.current !== entry.key) return true;
    if (!latest) return false;
    const id =
      entry.id ??
      latest.findLast(
        (exchange) =>
          !seen.has(exchange.id) && exchange.question === entry.question,
      )?.id;
    setEntries((all) =>
      merge(
        all.map((item) => (item.key === entry.key ? { ...item, id } : item)),
        latest,
      ),
    );
    return latest.some((exchange) => exchange.id === id);
  }

  async function send(entry: ChatEntry) {
    if (running.current) return;
    running.current = entry.key;
    setSending(true);
    const seen = new Set(entries.flatMap(({ id }) => id ?? []));
    change(entry.key, { answer: null, refusal: undefined });
    try {
      // Beim letzten Mal ging vielleicht nur die Antwort verloren. Dann nicht noch einmal fragen.
      const unsure = entry.refusal === "not_sent" && entry.id === undefined;
      if (unsure && (await recover(entry, seen))) return;
      const result = await ask(
        notebookId,
        entry.id === undefined
          ? { question: entry.question }
          : { retryOf: entry.id },
      );
      if (!("refused" in result)) return change(entry.key, result);
      const outdated =
        result.refused === "busy" ||
        (result.refused === "not_found" && entry.id !== undefined);
      if (outdated && (await recover(entry, seen))) return;
      change(entry.key, { refusal: result.refused });
    } catch (error) {
      console.error("Keine Antwort vom Server", error);
      if (!(await recover(entry, seen)))
        change(entry.key, { refusal: "not_sent" });
    } finally {
      if (running.current === entry.key) {
        running.current = undefined;
        setSending(false);
      }
    }
  }

  /** Eine laufende Antwort ist damit hinfällig, und man kann gleich neu fragen. Wirft, wenn es nicht klappt. */
  async function clear() {
    await clearExchanges(notebookId);
    running.current = undefined;
    setSending(false);
    setEntries([]);
  }

  return {
    entries,
    busy: sending || entries.some(isPending),
    ask(question: string) {
      if (running.current) return;
      const entry = { key: crypto.randomUUID(), question, answer: null };
      setEntries((all) => [...all, entry]);
      void send(entry);
    },
    retry: (entry: ChatEntry) => void send(entry),
    clear,
  };
}

export type Chat = ReturnType<typeof useChat>;

/** Der Stand vom Server, dahinter die Fragen, die nur hier stehen. Schlüssel bleiben, sonst springt die Anzeige. */
function merge(entries: ChatEntry[], latest: Exchange[]): ChatEntry[] {
  const keys = new Map(entries.map(({ id, key }) => [id, key]));
  return [
    ...latest.map((exchange) => ({
      ...exchange,
      key: keys.get(exchange.id) ?? String(exchange.id),
    })),
    ...entries.filter(({ id }) => id === undefined),
  ];
}
