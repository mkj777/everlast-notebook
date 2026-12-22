import { AsyncLocalStorage } from "node:async_hooks";

/** US-Dollar je Million Tokens, https://ai.google.dev/gemini-api/docs/pricing (22.12.2026). */
const PRICES = {
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-embedding-001": { input: 0.15, output: 0 },
} as const;

/**
 * Zählt die Kosten aller Anfragen an Google mit und lässt keine mehr durch, sobald die Grenze erreicht ist.
 * Die Adapter der App geben den Verbrauch nicht weiter, deshalb sitzt das vor `fetch`.
 */
export function watchCosts(maxUsd: number) {
  const send = globalThis.fetch;
  const scope = new AsyncLocalStorage<{ usd: number }>();
  let total = 0;
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const body = await request.clone().text();
    const model = (Object.keys(PRICES) as (keyof typeof PRICES)[]).find(
      (name) => request.url.includes(name) || body.includes(`"${name}"`),
    );
    if (!model) return send(request);
    if (total >= maxUsd)
      throw new Error(`Kostengrenze von ${maxUsd} $ erreicht`);
    const response = await send(request);
    if (!response.ok) return response;
    const { usage } = await response.clone().json();
    const price = PRICES[model];
    // Für Embeddings nennt Google keinen Verbrauch. Rund vier Zeichen sind ein Token.
    const spent =
      (usage
        ? (usage.total_input_tokens ?? 0) * price.input +
          ((usage.total_output_tokens ?? 0) +
            (usage.total_thought_tokens ?? 0)) *
            price.output
        : (body.length / 4) * price.input) / 1_000_000;
    total += spent;
    const current = scope.getStore();
    if (current) current.usd += spent;
    return response;
  };
  return {
    total: () => total,
    /** Führt eine Aufgabe aus und nennt ihre eigenen Kosten, auch wenn andere gleichzeitig laufen. */
    async of<T>(task: () => Promise<T>) {
      const own = { usd: 0 };
      const result = await scope.run(own, task);
      return { result, usd: own.usd };
    },
  };
}
