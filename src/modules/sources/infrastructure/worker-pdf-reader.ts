import { Worker } from "node:worker_threads";
import type { PdfReader } from "../application/ports";

type Result = Awaited<ReturnType<PdfReader["read"]>>;

/** Die Testdateien mit 30 bis 46 Seiten brauchen unter 1 s und 40 MB. */
const DEFAULT_LIMITS = { timeMs: 20_000, memoryMb: 512 };

/**
 * Liest ein PDF mit pdf.js in einem eigenen Thread. Eine Datei mit 1 MB kann sich beim Entpacken auf
 * mehrere GB aufblähen oder den Parser minutenlang beschäftigen. Im Thread der App ließe sich das nicht
 * abbrechen und nähme alle anderen Anfragen mit.
 */
export class WorkerPdfReader implements PdfReader {
  constructor(private readonly limits = DEFAULT_LIMITS) {}

  async read(pdf: Blob, { maxPages }: { maxPages: number }): Promise<Result> {
    const { timeMs, memoryMb } = this.limits;
    const data = new Uint8Array(await pdf.arrayBuffer());
    const worker = new Worker(new URL("./pdf-worker.ts", import.meta.url), {
      workerData: { data, maxPages },
      transferList: [data.buffer],
      // Gilt nur für Objekte. Entpackte Daten liegen außerhalb, die misst `watch`.
      resourceLimits: { maxOldGenerationSizeMb: memoryMb },
      // Der Parser braucht keine Schlüssel.
      env: {},
    });

    let watch: NodeJS.Timeout | undefined;
    let timer: NodeJS.Timeout | undefined;
    try {
      return await new Promise<Result>((resolve, reject) => {
        const tooComplex = () => resolve({ error: "too_complex" });
        timer = setTimeout(tooComplex, timeMs);
        watch = setInterval(() => {
          worker.getHeapStatistics().then(
            ({ used_heap_size, external_memory }) => {
              if (used_heap_size + external_memory > memoryMb * 1024 * 1024)
                tooComplex();
            },
            // Der Worker ist gerade fertig geworden.
            () => {},
          );
        }, 50);
        worker.once("message", resolve);
        worker.once("error", (error: NodeJS.ErrnoException) =>
          error.code === "ERR_WORKER_OUT_OF_MEMORY"
            ? tooComplex()
            : reject(error),
        );
        worker.once("exit", () =>
          reject(new Error("pdf-worker endete ohne Ergebnis")),
        );
      });
    } finally {
      clearTimeout(timer);
      clearInterval(watch);
      await worker.terminate();
    }
  }
}
