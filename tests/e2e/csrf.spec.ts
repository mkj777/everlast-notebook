import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect } from "@playwright/test";
import { admin, test } from "./notebook";

/**
 * Für SameSite zählt nur die Domain, nicht Subdomain oder Port. Eine Seite auf einer anderen Subdomain von
 * maximiliankielholz.de bekommt das Cookie also mitgeschickt. Hier spielt ein anderer Port diese Seite.
 */
test("eine Seite nebenan kann im Namen des Nutzers nichts auslösen", async ({
  page,
  notebookId,
  baseURL,
}) => {
  const neighbour = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html" });
    // Ein Formular als text/plain braucht keine Erlaubnis über CORS und kann gültiges JSON schicken.
    response.end(`
      <form id="upload" method="post" enctype="text/plain"
        action="${baseURL}/api/notebooks/${notebookId}/sources">
        <input name='{"sizeBytes":1,"filename":"' value='.pdf"}'>
      </form>
      <form id="logout" method="post" action="${baseURL}/logout"></form>`);
  });
  await new Promise<void>((done) => neighbour.listen(0, done));
  const { port } = neighbour.address() as AddressInfo;

  try {
    for (const form of ["upload", "logout"]) {
      const tab = await page.context().newPage();
      await tab.goto(`http://localhost:${port}`);
      const [sent] = await Promise.all([
        tab.waitForResponse((response) => response.url().startsWith(baseURL!)),
        tab.evaluate(
          (id) => (document.getElementById(id) as HTMLFormElement).submit(),
          form,
        ),
      ]);
      // Das Cookie kam mit, sonst bewiese der Test nichts.
      expect((await sent.request().allHeaders()).cookie).toBeTruthy();
      expect.soft(sent.status(), form).toBe(403);
    }
  } finally {
    neighbour.close();
  }

  const { data } = await admin
    .from("sources")
    .select("filename")
    .eq("notebook_id", notebookId)
    .throwOnError();
  expect.soft(data).toEqual([]);
  // Noch angemeldet: Die Anfrage kommt bei der (fehlenden) Route an.
  expect((await page.request.get("/api/neu")).status()).toBe(404);
});
