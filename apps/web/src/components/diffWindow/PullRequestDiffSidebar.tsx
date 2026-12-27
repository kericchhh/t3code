import type { PullRequestCommit } from "@t3tools/contracts/pullRequest";
import { T, useGT } from "gt-react";
import type { ReactNode } from "react";

import { CommitRow, DiffWindowFiles } from "./DiffWindowFiles";
import { textDirection } from "~/textDirection";

import type { DiffFileTreeEntry } from "../diffs/DiffFileTree";
import { RelativeTime } from "../RelativeTime";

export function PullRequestDiffSidebar({
  commits,
  selectedCommitOid,
  onSelectCommit,
  treeLabel,
  entries,
  expansionKey,
  selectedPath,
  onSelectFile,
  footer,
}: {
  commits: ReadonlyArray<PullRequestCommit>;
  selectedCommitOid: string | null;
  onSelectCommit: (oid: string | null) => void;
  treeLabel: string;
  entries: ReadonlyArray<DiffFileTreeEntry>;
  expansionKey: string;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
  footer: ReactNode;
}) {
  const gt = useGT();
  return (
    <DiffWindowFiles
      files={entries}
      filesLabel={treeLabel}
      expansionKey={expansionKey}
      selectedPath={selectedPath}
      onSelectFile={onSelectFile}
      footer={footer}
      historyLabel={gt`Commits (${{ count: commits.length }})`}
      history={
        commits.length ? (
          <ul
            aria-label={gt`Commits`}
            className="max-h-2/5 shrink-0 overflow-y-auto border-b border-border/60 py-1"
          >
            <CommitRow selected={selectedCommitOid === null} onSelect={() => onSelectCommit(null)}>
              <T>All commits</T>
            </CommitRow>
            {commits.map((commit) => (
              <CommitRow
                key={commit.oid}
                selected={commit.oid === selectedCommitOid}
                onSelect={() => onSelectCommit(commit.oid)}
              >
                <span className="w-full truncate" dir={textDirection(commit.messageHeadline)}>
                  {commit.messageHeadline}
                </span>
                <span className="flex gap-2 text-2xs text-muted-foreground">
                  <span className="font-mono">{commit.oid.slice(0, 7)}</span>
                  <RelativeTime timestamp={commit.committedDate} />
                </span>
              </CommitRow>
            ))}
          </ul>
        ) : null
      }
    />
  );
}
