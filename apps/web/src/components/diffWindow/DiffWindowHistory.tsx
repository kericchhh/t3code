import {
  branchChangesStatusRevision,
  revisionedQuery,
} from "@t3tools/client-runtime/state/revisionedQuery";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { T, part, plural, useGT, useMessages } from "gt-react";

import { cn } from "~/lib/utils";
import { useEnvironmentQuery } from "~/state/query";
import { reviewEnvironment } from "~/state/review";
import { vcsEnvironment } from "~/state/vcs";
import { textDirection } from "~/textDirection";

import { CommitRow } from "./DiffWindowFiles";
import { RelativeTime } from "../RelativeTime";

export function DiffWindowHistory({
  environmentId,
  cwd,
  baseRef,
  selectedCommitSha,
  onSelectCommit,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly baseRef: string | null;
  readonly selectedCommitSha: string | null;
  readonly onSelectCommit: (sha: string) => void;
}) {
  const gt = useGT();
  const messages = useMessages();
  const status = useEnvironmentQuery(vcsEnvironment.status({ environmentId, input: { cwd } }));
  const statusRevision = branchChangesStatusRevision(status.data);
  const query = useEnvironmentQuery(
    revisionedQuery(
      reviewEnvironment.branchCommits({
        environmentId,
        input: { cwd, ...(baseRef !== null ? { baseRef } : {}) },
      }),
      undefined,
      statusRevision === undefined ? {} : { detail: statusRevision },
    ),
    messages,
  );
  const commits = query.data?.commits ?? [];

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col overflow-y-auto py-1 text-xs",
        selectedCommitSha === null ? "flex-1" : "max-h-1/2 shrink-0 border-b border-border/60",
      )}
    >
      <ul aria-label={gt`Commits`}>
        {commits.map((commit) => {
          const selected = commit.sha === selectedCommitSha;
          return (
            <CommitRow
              key={commit.sha}
              selected={selected}
              onSelect={() => {
                if (!selected) onSelectCommit(commit.sha);
              }}
            >
              <span className="w-full truncate" dir={textDirection(commit.subject)}>
                {commit.subject}
              </span>
              <span className="flex gap-2 text-2xs text-muted-foreground">
                <span className="font-mono">{commit.sha.slice(0, 7)}</span>
                <RelativeTime timestamp={commit.committedAt} />
              </span>
            </CommitRow>
          );
        })}
      </ul>
      {query.error !== null || query.data === null || commits.length === 0 ? (
        <p className="px-3 py-1.5 text-muted-foreground">
          {query.error ??
            (query.data === null ? <T>Loading commits...</T> : <T>No commits on this branch.</T>)}
        </p>
      ) : query.data.truncated ? (
        <p className="px-3 py-1.5 text-muted-foreground">
          {gt`${plural(
            { count: commits.length },
            {
              one: part`Showing latest ${{ count: commits.length }} commits`,
              other: part`Showing latest ${{ count: commits.length }} commits`,
            },
          )}`}
        </p>
      ) : null}
    </div>
  );
}
