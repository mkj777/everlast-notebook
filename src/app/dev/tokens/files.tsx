import type { Ref } from "react";
import { Button } from "@/components/button";
import { FileTile } from "@/components/file-tile";
import { Plus } from "@/components/icons";
import { FilesSkeleton } from "@/components/skeleton";
import type { SourceFile, Workspace } from "./workspace";

export function Files({
  workspace,
  loading,
  addButton,
  onOpen,
  onRemove,
}: {
  workspace: Workspace;
  loading: boolean;
  addButton: Ref<HTMLButtonElement>;
  onOpen: (id: string) => void;
  onRemove: (file: SourceFile) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-2 py-2 pr-3 pl-6">
        <h1 className="text-title">Arbeitszeit</h1>
        <Button ref={addButton} icon={<Plus />} onClick={workspace.add}>
          Hinzufügen
        </Button>
      </div>
      {loading ? (
        <FilesSkeleton />
      ) : (
        <ul className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto p-3 pt-0">
          {workspace.files.map((file) => (
            <FileTile
              key={file.id}
              {...file}
              open={file.id === workspace.file?.id}
              onOpen={() => onOpen(file.id)}
              onRemove={() => onRemove(file)}
            />
          ))}
        </ul>
      )}
    </>
  );
}
