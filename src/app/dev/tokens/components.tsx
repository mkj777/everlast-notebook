"use client";

import { useState, type ReactNode } from "react";
import { Button, IconButton } from "@/components/button";
import {
  ConfirmDialog,
  Dialog,
  DialogActions,
  DialogClose,
} from "@/components/dialog";
import { TextArea, TextField } from "@/components/field";
import { FileTile } from "@/components/file-tile";
import { ArrowUp, Close, Plus } from "@/components/icons";
import { Menu, MenuItem } from "@/components/menu";
import { Popover } from "@/components/popover";
import { Tab, TabList, TabPanel, Tabs } from "@/components/tabs";
import { showToast } from "@/components/toast";
import { Group } from "./specimens";

/** Jede Komponente in jedem Zustand. Leerzustand und Meldungen stehen darüber bei den Zuständen. */
export function Components() {
  return (
    <>
      <Group title="Buttons">
        <Panel>
          <Row>
            <Button variant="primary" icon={<Plus />}>
              Hinzufügen
            </Button>
            <Button>Umbenennen</Button>
            <Button variant="outline">Erneut versuchen</Button>
            <Button variant="danger">Löschen</Button>
            <IconButton label="Schließen">
              <Close />
            </IconButton>
            <IconButton label="Frage senden" variant="primary">
              <ArrowUp />
            </IconButton>
          </Row>
          <Row>
            <Button variant="primary" icon={<Plus />} disabled>
              Hinzufügen
            </Button>
            <Button disabled>Umbenennen</Button>
            <Button variant="outline" disabled>
              Erneut versuchen
            </Button>
            <Button variant="danger" disabled>
              Löschen
            </Button>
            <IconButton label="Frage senden" variant="primary" disabled>
              <ArrowUp />
            </IconButton>
          </Row>
          <Row>
            <Button variant="primary" icon={<Plus />} busy>
              Hinzufügen
            </Button>
            <Button busy>Speichern</Button>
            <Button variant="outline" busy>
              Erneut versuchen
            </Button>
            <Button variant="danger" busy>
              Löschen
            </Button>
          </Row>
        </Panel>
      </Group>

      <Group title="Felder">
        <Panel>
          <div className="grid grid-cols-1 gap-6 tablet:grid-cols-2">
            <TextField label="Name" placeholder="Arbeitszeit" />
            <TextField
              label="E-Mail"
              type="email"
              defaultValue="max@"
              error="Nach dem @ fehlt etwas, zum Beispiel example.com."
            />
            <TextField
              label="Frage"
              disabled
              hint="Füge zuerst eine Datei hinzu."
            />
            <TextArea
              label="Beschreibung"
              defaultValue="Alles zu Pausen, Ruhezeiten und Gleitzeit."
            />
          </div>
        </Panel>
      </Group>

      <Group title="Dialoge">
        <Panel>
          <Row>
            <RenameDialog />
            <DeleteDialog />
            <DeleteDialog fails />
          </Row>
        </Panel>
      </Group>

      <Group title="Menü, Popover, Toast">
        <Panel>
          <Row>
            <Menu trigger={<Button>Mehr</Button>}>
              <MenuItem onClick={() => showToast("Umbenannt")}>
                Umbenennen
              </MenuItem>
              <MenuItem disabled onClick={() => {}}>
                Teilen
              </MenuItem>
              <MenuItem danger onClick={() => showToast("Notebook gelöscht")}>
                Löschen
              </MenuItem>
            </Menu>
            <Popover
              trigger={<Button variant="outline">Was geht hinein?</Button>}
              title="PDFs mit Text"
            >
              Ein Scan besteht nur aus Bildern. Darin findet die Suche nichts.
            </Popover>
            <Button onClick={() => showToast("Datei entfernt")}>
              Toast zeigen
            </Button>
          </Row>
        </Panel>
      </Group>

      <Group title="Tabs">
        <Tabs defaultValue="files" className="grid grid-cols-1 gap-2">
          <TabList label="Beispiel">
            <Tab value="files">Dateien</Tab>
            <Tab value="chat">Chat</Tab>
          </TabList>
          <TabPanel value="files" className="rounded-panel bg-surface p-6">
            Drei Dateien
          </TabPanel>
          <TabPanel value="chat" className="rounded-panel bg-surface p-6">
            Zwei Fragen
          </TabPanel>
        </Tabs>
      </Group>

      <Group title="Dateikacheln">
        <Panel>
          <Tiles />
        </Panel>
      </Group>
    </>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 rounded-panel bg-surface p-4 tablet:p-8">
      {children}
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

function RenameDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title="Notebook umbenennen"
      trigger={<Button>Umbenennen</Button>}
      open={open}
      onOpenChange={setOpen}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setOpen(false);
          showToast("Umbenannt");
        }}
      >
        <TextField label="Name" name="name" defaultValue="Arbeitszeit" />
        <DialogActions>
          <DialogClose>Abbrechen</DialogClose>
          <Button type="submit" variant="primary">
            Umbenennen
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function DeleteDialog({ fails = false }: { fails?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
      >
        {fails ? "Löschen scheitert" : "Löschen"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="„Arbeitszeit“ löschen?"
        description="Drei Dateien und alle Fragen und Antworten gehen verloren. Das lässt sich nicht rückgängig machen."
        action="Notebook löschen"
        busy={busy}
        error={error}
        onConfirm={() => {
          setBusy(true);
          setError(undefined);
          setTimeout(() => {
            setBusy(false);
            if (fails) {
              setError("Keine Verbindung. Versuch es gleich noch einmal.");
              return;
            }
            setOpen(false);
            showToast("Notebook gelöscht");
          }, 1500);
        }}
      />
    </>
  );
}

const TILES = [
  { name: "Arbeitszeitgesetz", info: "PDF, 14 Seiten" },
  { name: "Geöffnet", info: "PDF, 3 Seiten" },
  { name: "Gleitzeit", info: "Wird hochgeladen", state: "busy" },
  { name: "Aushang", info: "Kein lesbarer Text", state: "failed" },
  {
    name: "Betriebsvereinbarung_Arbeitszeiterfassung_Endfassung_2026",
    info: "PDF, 128 Seiten",
  },
] as const;

function Tiles() {
  const [open, setOpen] = useState("Geöffnet");
  return (
    <ul className="grid max-w-rail grid-cols-2 content-start gap-2">
      {TILES.map((tile) => (
        <FileTile
          key={tile.name}
          {...tile}
          format="PDF"
          open={tile.name === open}
          onOpen={() => setOpen(tile.name)}
          onRemove={() => showToast("Datei entfernt")}
        />
      ))}
    </ul>
  );
}
