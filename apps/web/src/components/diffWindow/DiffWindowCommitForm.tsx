import { T, part, plural, useGT } from "gt-react";
import {
  SquareArrowUpRightIcon,
  SquareDotIcon,
  SquareMinusIcon,
  SquarePlusIcon,
} from "lucide-react";

import { cn } from "~/lib/utils";

import type { DiffFileTreeEntry } from "../diffs/DiffFileTree";
import type { GitCommitForm } from "../GitActionsControl";
import { StartTruncatedPath } from "../StartTruncatedPath";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Spinner } from "../ui/spinner";
import { Textarea } from "../ui/textarea";

function revealSelectedFile(node: HTMLButtonElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}

export function DiffWindowCommitForm({
  form,
  query,
  diffFiles,
  selectedPath,
  onSelectFile,
}: {
  readonly form: GitCommitForm;
  readonly query: string;
  readonly diffFiles: ReadonlyArray<DiffFileTreeEntry>;
  readonly selectedPath: string | null;
  readonly onSelectFile: (path: string) => void;
}) {
  const gt = useGT();

  const files = form.files ?? [];
  const diffPositions = new Map(
    diffFiles.map(({ path, status }, index) => [path, { index, status }]),
  );
  const shownFiles = files
    .filter((file) => file.path.toLowerCase().includes(query))
    .toSorted(
      (left, right) =>
        (diffPositions.get(left.path)?.index ?? diffFiles.length) -
        (diffPositions.get(right.path)?.index ?? diffFiles.length),
    );
  const allSelected = form.selectedCount === files.length;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {form.error !== null ? (
        <div
          role="alert"
          className="m-2 flex items-center justify-between gap-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive"
        >
          <span className="min-w-0 break-words">{form.error}</span>
          <Button variant="outline" size="xs" onClick={form.retry}>
            <T>Retry</T>
          </Button>
        </div>
      ) : form.files === null ? (
        <div className="flex flex-1 items-start p-3">
          <Spinner size="sm" />
        </div>
      ) : (
        <>
          {files.length > 0 ? (
            <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/60 px-3 text-xs text-muted-foreground">
              <Checkbox
                aria-label={gt`Include all files`}
                disabled={form.busy}
                checked={allSelected}
                indeterminate={!allSelected && form.selectedCount > 0}
                onCheckedChange={() => form.setAllFilesIncluded(!allSelected)}
              />
              <span className="tabular-nums">
                {gt`${{ selected: form.selectedCount }} of ${{ total: files.length }} files`}
              </span>
            </div>
          ) : null}
          <ul aria-label={gt`Uncommitted files`} className="min-h-0 flex-1 overflow-y-auto py-1">
            {shownFiles.map((file) => {
              const status = diffPositions.get(file.path)?.status;
              const excluded = form.excludedFiles.has(file.path);
              const selected = file.path === selectedPath;
              return (
                <li
                  key={file.path}
                  className={cn(
                    "flex items-center gap-2 px-3 text-xs [content-visibility:auto] [contain-intrinsic-block-size:1.75rem] hover:bg-accent/50",
                    selected && "bg-accent text-accent-foreground",
                  )}
                >
                  <Checkbox
                    aria-label={gt`Include ${{ path: file.path }}`}
                    disabled={form.busy}
                    checked={!excluded}
                    onCheckedChange={(checked) => form.setFileIncluded(file.path, checked)}
                  />
                  <button
                    type="button"
                    ref={selected ? revealSelectedFile : undefined}
                    aria-current={selected ? "true" : undefined}
                    aria-description={gt`${{ additions: file.insertions }} additions, ${{ deletions: file.deletions }} deletions`}
                    disabled={!diffPositions.has(file.path)}
                    className="flex h-7 min-w-0 flex-1 items-center gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    onClick={() => onSelectFile(file.path)}
                  >
                    <StartTruncatedPath
                      path={file.path}
                      className={excluded ? "flex-1 text-muted-foreground" : "flex-1"}
                    />
                    {status === "added" || status === "untracked" ? (
                      <SquarePlusIcon
                        aria-hidden
                        className="size-4 shrink-0 text-diff-addition-foreground"
                      />
                    ) : status === "deleted" ? (
                      <SquareMinusIcon
                        aria-hidden
                        className="size-4 shrink-0 text-diff-deletion-foreground"
                      />
                    ) : status === "renamed" ? (
                      <SquareArrowUpRightIcon
                        aria-hidden
                        className="size-4 shrink-0 text-info-foreground"
                      />
                    ) : status === "modified" ? (
                      <SquareDotIcon
                        aria-hidden
                        className="size-4 shrink-0 text-warning-foreground"
                      />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="flex shrink-0 flex-col gap-2 border-t border-border/60 p-3">
        <Textarea
          size="sm"
          rows={3}
          disabled={form.busy}
          value={form.message}
          aria-label={gt`Commit message (optional)`}
          placeholder={gt`Leave empty to auto-generate`}
          onChange={(event) => form.setMessage(event.target.value)}
        />
        <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span dir="ltr" className="min-w-0 truncate">
            {form.refName ?? gt`(detached HEAD)`}
          </span>
          {form.isDefaultRef ? (
            <span className="shrink-0 text-warning">
              <T>Default branch</T>
            </span>
          ) : null}
        </div>
        <Button size="sm" disabled={!form.canCommit} onClick={() => form.commit(false)}>
          {gt`${plural(
            { count: form.selectedCount },
            {
              one: part`Commit ${{ count: form.selectedCount }} file`,
              other: part`Commit ${{ count: form.selectedCount }} files`,
            },
          )}`}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!form.canCommitOnNewBranch}
          onClick={() => form.commit(true)}
        >
          <T>Commit on new branch</T>
        </Button>
        {form.status !== null ? (
          <p role="status" className="truncate text-xs text-muted-foreground">
            {form.status}
          </p>
        ) : null}
      </div>
    </div>
  );
}
