import { T, useGT } from "gt-react";
import { type ReactNode, useState } from "react";
import { cn } from "~/lib/utils";
import { DiffFileTree, type DiffFileTreeEntry } from "../diffs/DiffFileTree";
import { FileExplorerPane } from "../files/FileExplorerPane";
import { InputGroup, InputGroupInput } from "../ui/input-group";
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import { useDiffWindowFileKeys } from "./useDiffWindowFileKeys";

export function CommitRow({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={selected ? "true" : undefined}
        className={cn(
          "flex w-full flex-col gap-0.5 px-3 py-1.5 text-left text-xs outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          selected && "bg-accent text-accent-foreground",
        )}
        onClick={onSelect}
      >
        {children}
      </button>
    </li>
  );
}

export function DiffWindowFiles({
  files,
  filesLabel,
  expansionKey,
  selectedPath,
  onSelectFile,
  historyLabel,
  history,
  hideFilesInHistory,
  footer,
  renderFileList,
}: {
  files: readonly DiffFileTreeEntry[];
  filesLabel: string;
  expansionKey: string | undefined;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
  historyLabel: ReactNode;
  history: ReactNode;
  hideFilesInHistory?: boolean;
  footer?: ReactNode;
  renderFileList?: (query: string) => ReactNode;
}) {
  const gt = useGT();
  const [requestedTab, setRequestedTab] = useState<"files" | "commits">("files");
  const tab = history == null ? "files" : requestedTab;
  const listsFiles = tab === "files" || !hideFilesInHistory;
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const shownFiles = query
    ? files.filter((file) => file.path.toLowerCase().includes(query))
    : files;
  const rootRef = useDiffWindowFileKeys({
    paths: listsFiles ? shownFiles.map((file) => file.path) : [],
    selectedPath,
    onSelectFile,
  });
  return (
    <FileExplorerPane
      resizable
      side="left"
      storageKey="t3code:diff-window-sidebar-width"
      defaultWidth={300}
      defaultWidthFraction={0.4}
      minWidth={192}
      resizeLabel={gt`Resize diff window sidebar`}
    >
      <div ref={rootRef} className="flex min-h-0 min-w-0 flex-1 flex-col">
        {history != null ? (
          <div className="flex h-10 shrink-0 items-center border-b border-border/60 px-2">
            <ToggleGroup
              aria-label={gt`Diff window sidebar`}
              variant="segmented"
              value={[tab]}
              onValueChange={(value) => {
                const next = value[0];
                if (next === "files" || next === "commits") setRequestedTab(next);
              }}
            >
              <Toggle value="files">
                <T>Files</T>
              </Toggle>
              <Toggle value="commits">{historyLabel}</Toggle>
            </ToggleGroup>
          </div>
        ) : null}
        {tab === "commits" ? history : null}
        {listsFiles ? (
          <div className="shrink-0 border-b border-border/60 p-1.5">
            <InputGroup variant="ghost">
              <InputGroupInput
                dir="ltr"
                type="text"
                role="searchbox"
                size="sm"
                value={filter}
                aria-label={gt`Filter files`}
                placeholder={gt`Filter files`}
                spellCheck={false}
                onChange={(event) => setFilter(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Escape" || event.nativeEvent.isComposing || filter === "")
                    return;
                  event.preventDefault();
                  event.stopPropagation();
                  setFilter("");
                }}
              />
            </InputGroup>
          </div>
        ) : null}
        {listsFiles
          ? ((tab === "files" ? renderFileList?.(query) : null) ?? (
              <DiffFileTree
                squareStatusIcons
                ariaLabel={filesLabel}
                entries={shownFiles}
                expansionKey={expansionKey}
                selectedPath={selectedPath}
                onSelectFile={onSelectFile}
                footer={footer}
              />
            ))
          : null}
      </div>
    </FileExplorerPane>
  );
}
