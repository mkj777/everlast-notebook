"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionClient, requireUser } from "@/app/session";
import { getAdminClient, getSourceDeps } from "@/app/sources";
import {
  createNotebook,
  deleteNotebook,
  renameNotebook,
} from "@/modules/notebooks/application/manage-notebooks";
import {
  SupabaseNotebookRecords,
  SupabaseOwnNotebooks,
} from "@/modules/notebooks/infrastructure/supabase-notebooks";

// Jeder angemeldete Nutzer kann diese Funktionen mit beliebigen Werten aufrufen, auch ohne unsere Oberfläche.
const uuid = z.uuid();
const renameInput = z.tuple([uuid, z.string()]);

const getOwnNotebooks = async () =>
  new SupabaseOwnNotebooks(await getSessionClient());

export async function createNotebookAction(): Promise<void> {
  await requireUser();
  const id = await createNotebook(await getOwnNotebooks());
  // Sonst zeigt „Zurück“ im Browser die alte Liste.
  refresh();
  redirect(`/notebooks/${id}`);
}

export type RenameResult = Awaited<ReturnType<typeof renameNotebook>>;

export async function renameNotebookAction(
  notebookId: string,
  title: string,
): Promise<RenameResult> {
  await requireUser();
  const input = renameInput.safeParse([notebookId, title]);
  if (!input.success) return "not_found";
  const result = await renameNotebook(...input.data, await getOwnNotebooks());
  if (result === "ok") refresh();
  return result;
}

export type DeleteResult = "ok" | "not_found" | "failed";

export async function deleteNotebookAction(
  notebookId: string,
): Promise<DeleteResult> {
  await requireUser();
  const id = uuid.safeParse(notebookId);
  if (!id.success) return "not_found";
  try {
    const deleted = await deleteNotebook(id.data, {
      sources: await getSourceDeps(),
      records: new SupabaseNotebookRecords(getAdminClient()),
    });
    // Kein refresh(): Im Notebook erschiene kurz „gibt es nicht“, bevor die Liste kommt.
    return deleted ? "ok" : "not_found";
  } catch (error) {
    console.error("Notebook löschen gescheitert", error);
    return "failed";
  }
}
