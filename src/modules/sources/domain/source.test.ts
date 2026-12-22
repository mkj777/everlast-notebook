import { expect, it } from "vitest";
import { currentState, type SourceState } from "./source";

const now = new Date("2026-12-22T12:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

const uploading: SourceState = { status: "uploading" };
const processing: SourceState = { status: "processing" };

it.each([
  ["lädt noch hoch", uploading, ago(14), null, uploading],
  [
    "kommt nicht mehr an",
    uploading,
    ago(16),
    null,
    { status: "failed", error: "upload_aborted" },
  ],
  ["wird noch verarbeitet", processing, ago(90), ago(5), processing],
  [
    "bleibt beim Verarbeiten hängen",
    processing,
    ago(90),
    ago(7),
    { status: "failed", error: "interrupted" },
  ],
  [
    "ist lange bereit",
    { status: "ready" },
    ago(9999),
    ago(9998),
    { status: "ready" },
  ],
] as const)("%s", (_case, state, createdAt, processingStartedAt, expected) => {
  expect(currentState({ state, createdAt, processingStartedAt }, now)).toEqual(
    expected,
  );
});
