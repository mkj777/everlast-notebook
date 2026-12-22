import { useRef, type Ref } from "react";
import { IconButton } from "@/components/button";
import { Ellipsis, Eraser, Pencil, Trash2 } from "@/components/icons";
import { Menu, MenuItem } from "@/components/menu";

export function NotebookMenu({
  title,
  button,
  onRename,
  onClear,
  onDelete,
}: {
  title: string;
  button: Ref<HTMLButtonElement>;
  onRename: () => void;
  /** Fehlt, wenn es nichts zu leeren gibt oder der Verlauf nicht zu sehen ist. */
  onClear?: () => void;
  onDelete: () => void;
}) {
  // Der Fokus gehört danach dem Feld oder dem Dialog. Ginge er zurück zum Auslöser, verlöre ihn das Feld
  // gleich wieder und würde schließen.
  const chosen = useRef(false);
  const choose = (action: () => void) => () => {
    chosen.current = true;
    action();
  };
  return (
    <Menu
      finalFocus={() => {
        const back = !chosen.current;
        chosen.current = false;
        return back;
      }}
      trigger={
        <IconButton ref={button} label={`Optionen für ${title}`} variant="bare">
          <Ellipsis />
        </IconButton>
      }
    >
      <MenuItem icon={<Pencil />} onClick={choose(onRename)}>
        Umbenennen
      </MenuItem>
      {onClear && (
        <MenuItem icon={<Eraser />} onClick={choose(onClear)}>
          Verlauf leeren
        </MenuItem>
      )}
      <MenuItem danger icon={<Trash2 />} onClick={choose(onDelete)}>
        Löschen
      </MenuItem>
    </Menu>
  );
}
