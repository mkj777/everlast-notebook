// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Tab, TabArea, TabList, TabPanel, Tabs } from "./tabs";

afterEach(cleanup);

const list = (
  <TabList label="Bereich">
    <Tab value="files">Dateien</Tab>
    <Tab value="chat">Chat</Tab>
  </TabList>
);

it("wechselt mit den Pfeiltasten", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <Tabs defaultValue="files" onValueChange={change}>
      {list}
      <TabPanel value="files">Drei Dateien</TabPanel>
      <TabPanel value="chat">Zwei Fragen</TabPanel>
    </Tabs>,
  );
  await user.tab();
  await user.keyboard("{ArrowRight}");

  await waitFor(() => expect(screen.getByText("Zwei Fragen")).toBeTruthy());
  expect(screen.queryByText("Drei Dateien")).toBeNull();
  expect(change).toHaveBeenCalledTimes(1);
});

it("TabArea bleibt bedienbar, auch wenn ein anderer Tab gewählt ist", () => {
  render(
    <Tabs defaultValue="chat">
      {list}
      <TabArea value="files" label="Dateien">
        <button>Hinzufügen</button>
      </TabArea>
      <TabArea value="chat" label="Chat">
        Zwei Fragen
      </TabArea>
    </Tabs>,
  );
  const area = screen.getByRole("tabpanel", { name: "Dateien" });
  expect(area.hasAttribute("inert")).toBe(false);
  expect(screen.getByRole("button", { name: "Hinzufügen" })).toBeTruthy();
  expect(
    screen.getByRole("tab", { name: "Dateien" }).getAttribute("aria-controls"),
  ).toBe(area.id);
});
