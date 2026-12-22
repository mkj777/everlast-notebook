import type { SupabaseClient } from "@supabase/supabase-js";
import type { CoverRecords, OwnCovers } from "../application/ports";
import { MAX_COVER_ATTEMPTS } from "../domain/cover";

/** Mit der Session des Nutzers. Row Level Security entscheidet, was er sieht. */
export class SupabaseOwnCovers implements OwnCovers {
  constructor(private readonly session: SupabaseClient) {}

  /** Ein Nutzer hat höchstens 600 (Migration `covers`), Supabase liefert bis zu 1000 Zeilen. */
  async list(): Promise<Set<string>> {
    const { data } = await this.session
      .from("covers")
      .select("source_id")
      .not("image", "is", null)
      .overrideTypes<{ source_id: string }[], { merge: false }>()
      .throwOnError();
    return new Set(data.map((row) => row.source_id));
  }

  async listGivenUp(): Promise<Set<string>> {
    const { data } = await this.session
      .from("covers")
      .select("source_id")
      .is("image", null)
      .gte("attempts", MAX_COVER_ATTEMPTS)
      .overrideTypes<{ source_id: string }[], { merge: false }>()
      .throwOnError();
    return new Set(data.map((row) => row.source_id));
  }

  async read(sourceId: string) {
    const { data } = await this.session
      .from("covers")
      .select("image")
      .eq("source_id", sourceId)
      .maybeSingle<{ image: string | null }>()
      .throwOnError();
    // Postgres liefert Bytes als `\x` und Hexadezimalzahlen.
    return data?.image
      ? new Uint8Array(Buffer.from(data.image.slice(2), "hex"))
      : null;
  }
}

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/** Mit den Rechten des Servers. Wem die Quelle gehört, hat der Anwendungsfall vorher geprüft. */
export class SupabaseCoverRecords implements CoverRecords {
  constructor(private readonly admin: SupabaseClient) {}

  async start(
    sourceId: string,
    limits: { maxAttempts: number; abandonedBefore: Date },
  ): Promise<boolean> {
    const { error } = await this.admin
      .from("covers")
      .insert({ source_id: sourceId });
    if (!error) return true;
    if (error.code === FOREIGN_KEY_VIOLATION || error.message === "covers_full")
      return false;
    if (error.code !== UNIQUE_VIOLATION) throw error;

    const { data: abandoned } = await this.admin
      .from("covers")
      .select("attempts")
      .eq("source_id", sourceId)
      .is("image", null)
      .lt("attempts", limits.maxAttempts)
      .lt("started_at", limits.abandonedBefore.toISOString())
      .maybeSingle<{ attempts: number }>()
      .throwOnError();
    if (!abandoned) return false;
    const { data } = await this.admin
      .from("covers")
      .update({
        attempts: abandoned.attempts + 1,
        started_at: new Date().toISOString(),
      })
      .eq("source_id", sourceId)
      // Von zwei gleichzeitigen Versuchen sieht nur einer noch diese Zahl.
      .eq("attempts", abandoned.attempts)
      .select("source_id")
      .throwOnError();
    return data.length > 0;
  }

  async save(sourceId: string, image: Uint8Array): Promise<boolean> {
    const { data } = await this.admin
      .from("covers")
      .update({ image: `\\x${Buffer.from(image).toString("hex")}` })
      .eq("source_id", sourceId)
      .is("image", null)
      .select("source_id")
      .throwOnError();
    return data.length > 0;
  }
}
