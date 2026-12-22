import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, type APIRequestContext } from "@playwright/test";
import { admin, createNotebook, fixture, test } from "./notebook";

// Was ein Nutzer ohne unsere Oberfläche an die Schnittstelle schicken kann.

const announce = (
  request: APIRequestContext,
  notebookId: string,
  data: object = { filename: "gut.pdf", sizeBytes: 100_000 },
) => request.post(`/api/notebooks/${notebookId}/sources`, { data });

const send = (request: APIRequestContext, url: string, data: Buffer) =>
  request.put(url, { data, headers: { "content-type": "application/pdf" } });

async function status(id: string) {
  const { data } = await admin
    .from("sources")
    .select("status, error_code")
    .eq("id", id)
    .maybeSingle()
    .throwOnError();
  return data && [data.status, data.error_code];
}

test("ankündigen, hochladen, verarbeiten, löschen", async ({
  page: { request },
  notebookId,
}) => {
  const announced = await announce(request, notebookId);
  expect(announced.status()).toBe(201);
  const { source, uploadUrl } = await announced.json();
  const pdf = await readFile(fixture("gut.pdf"));
  expect((await send(request, uploadUrl, pdf)).status()).toBe(200);
  // Ein zweites Mal gilt die URL nicht.
  expect((await send(request, uploadUrl, pdf)).ok()).toBe(false);

  const process = () => request.post(`/api/sources/${source.id}/process`);
  const open = () => request.get(`/api/sources/${source.id}/file`);
  // Ungeprüft gibt es die Datei nicht zu lesen.
  expect((await open()).status()).toBe(404);
  expect((await process()).status()).toBe(202);
  await expect.poll(() => status(source.id)).toEqual(["ready", null]);
  expect((await process()).status()).toBe(404);

  const { url } = await (await open()).json();
  expect(await (await request.get(url)).body()).toEqual(pdf);
  // Ohne die Signatur bleibt der Bucket zu.
  expect((await request.get(url.split("?")[0])).ok()).toBe(false);

  const remove = () => request.delete(`/api/sources/${source.id}`);
  expect((await remove()).status()).toBe(204);
  expect((await remove()).status()).toBe(404);
  expect(await status(source.id)).toBeNull();
  const files = await admin.storage
    .from("sources")
    .list(`${await owner(notebookId)}/${notebookId}`);
  expect(files.data).toEqual([]);
});

async function owner(notebookId: string) {
  const { data } = await admin
    .from("notebooks")
    .select("user_id")
    .eq("id", notebookId)
    .single()
    .throwOnError();
  return data.user_id;
}

test("fremde und erfundene IDs ergeben denselben Fehler und ändern nichts", async ({
  page: { request },
  notebookId,
}) => {
  const stranger = await admin.auth.admin.createUser({
    email: `${randomUUID()}@example.com`,
    email_confirm: true,
  });
  const strangerId = stranger.data.user!.id;
  const theirs = await createNotebook(strangerId);
  const { data: source } = await admin
    .from("sources")
    .insert({
      user_id: strangerId,
      notebook_id: theirs,
      filename: "geheim.pdf",
      size_bytes: 1,
    })
    .select()
    .single()
    .throwOnError();

  for (const id of [theirs, randomUUID(), "keine-uuid"]) {
    expect((await announce(request, id)).status()).toBe(404);
    const list = await request.get(`/api/notebooks/${id}/sources`);
    expect(await list.text()).not.toContain("geheim");
  }
  for (const id of [source.id, randomUUID(), "keine-uuid"]) {
    expect((await request.post(`/api/sources/${id}/process`)).status()).toBe(
      404,
    );
    expect((await request.delete(`/api/sources/${id}`)).status()).toBe(404);
    expect((await request.get(`/api/sources/${id}/file`)).status()).toBe(404);
    await request.post(`/api/sources/${id}/abort`);
  }
  expect(await status(source.id)).toEqual(["uploading", null]);
  expect((await announce(request, notebookId)).status()).toBe(201);
  await admin.auth.admin.deleteUser(strangerId);
});

test("lehnt unsinnige und zu große Ankündigungen ab", async ({
  page: { request },
  notebookId,
}) => {
  for (const data of [
    {},
    { filename: "x.pdf", sizeBytes: -1 },
    { filename: "x.pdf", sizeBytes: "1" },
    { filename: { toString: 1 }, sizeBytes: 1 },
  ])
    expect((await announce(request, notebookId, data)).status()).toBe(400);
  const large = { filename: "x.pdf", sizeBytes: 20 * 1024 * 1024 + 1 };
  expect((await announce(request, notebookId, large)).status()).toBe(413);
});

test("prüft die Datei, die wirklich ankam", async ({
  page: { request },
  notebookId,
}) => {
  const { source, uploadUrl } = await (
    await announce(request, notebookId)
  ).json();
  await send(request, uploadUrl, await readFile(fixture("speicherbombe.pdf")));
  await request.post(`/api/sources/${source.id}/process`);
  await expect
    .poll(() => status(source.id), { timeout: 20_000 })
    .toEqual(["failed", "too_complex"]);
});
