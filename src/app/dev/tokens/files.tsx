import { FileTile } from "@/components/file-tile";
import { FilesSkeleton } from "@/components/skeleton";
import type { SourceFile, Workspace } from "./workspace";

export function Files({
  workspace,
  loading,
  onOpen,
  onRemove,
}: {
  workspace: Workspace;
  loading: boolean;
  onOpen: (id: string) => void;
  onRemove: (file: SourceFile) => void;
}) {
  if (loading) return <FilesSkeleton />;
  return (
    <ul className="grid min-h-0 grid-cols-2 content-start gap-2 overflow-y-auto">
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
  );
}
