import { Ellipsis, Pencil } from "lucide-react";
import { useRef, type Ref } from "react";
import { IconButton } from "@/components/button";
import { Trash } from "@/components/icons";
import { Menu, MenuItem } from "@/components/menu";

export function NotebookMenu({
  title,
  button,
  onRename,
  onDelete,
}: {
  title: string;
  button: Ref<HTMLButtonElement>;
  onRename: () => void;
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
          <Ellipsis aria-hidden className="size-icon" />
        </IconButton>
      }
    >
      <MenuItem
        icon={<Pencil aria-hidden className="size-icon" />}
        onClick={choose(onRename)}
      >
        Umbenennen
      </MenuItem>
      <MenuItem danger icon={<Trash />} onClick={choose(onDelete)}>
        Löschen
      </MenuItem>
    </Menu>
  );
}
