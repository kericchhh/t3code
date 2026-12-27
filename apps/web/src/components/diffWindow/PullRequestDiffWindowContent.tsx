import { sourceControlClients } from "@t3tools/client-runtime/source-control-clients";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { PullRequestRef } from "@t3tools/contracts/pullRequest";
import { useGT } from "gt-react";
import { lazy, Suspense, useState } from "react";

import { useLiveRefresh } from "~/hooks/useLiveRefresh";
import { useProject } from "~/state/entities";
import { usePullRequestTurnRefresh } from "~/state/pullRequests";

import { DiffPanelLoadingState } from "../DiffPanelShell";
import { changeRequestTermKind } from "../pullRequest/changeRequestTerm";
import { PullRequestActivityUnavailableState } from "../pullRequest/PullRequestActivityUnavailableState";
import { resolvePullRequestReferenceHost } from "../pullRequest/pullRequestDetail.logic";
import { PullRequestMarkdownContext } from "../pullRequest/PullRequestMarkdown";
import { pullRequestMarkdownContext } from "../pullRequest/pullRequestMarkdown.logic";
import { PullRequestsUnavailableState } from "../pullRequest/PullRequestsUnavailableState";
import {
  internPullRequestReference,
  pullRequestRefKey,
  usePullRequestDetail,
} from "../pullRequest/usePullRequestDetail";

const PullRequestCodeTab = lazy(() => import("../pullRequest/PullRequestCodeTab"));

const ignoreScroller = () => {};

export function PullRequestDiffWindowContent({
  environmentId,
  threadRef,
  reference: requestedReference,
}: {
  environmentId: EnvironmentId;
  threadRef: ScopedThreadRef;
  reference: PullRequestRef;
}) {
  const gt = useGT();
  const project = useProject({ environmentId, projectId: requestedReference.projectId });
  const reference = internPullRequestReference(
    resolvePullRequestReferenceHost(requestedReference, project?.repositoryIdentity),
  );
  const [selectedCommitOid, setSelectedCommitOid] = useState<string | null>(null);
  const turnRefresh = usePullRequestTurnRefresh(environmentId, reference);
  const { detailQuery, activityQuery, activity, activityRevalidations, detail } =
    usePullRequestDetail(environmentId, reference, null);
  const refresh = () => {
    detailQuery.refresh();
    activityQuery.refresh();
  };
  const viewKey = `${environmentId}:${pullRequestRefKey(reference)}`;
  useLiveRefresh(() => detailQuery.refresh(), { key: `pull-request:${viewKey}` });

  const loading = <DiffPanelLoadingState label={gt`Loading…`} />;
  if (detail === null) {
    return detailQuery.error === null ? (
      loading
    ) : (
      <PullRequestsUnavailableState
        title={gt`Could not load pull request`}
        error={detailQuery.error}
        refreshing={detailQuery.isPending}
        onRetry={refresh}
      />
    );
  }
  return (
    <PullRequestMarkdownContext
      value={pullRequestMarkdownContext(
        detail.provider,
        detail.url,
        detail.repository,
        threadRef,
        reference.projectId,
      )}
    >
      <div className="flex h-full min-h-0 flex-col">
        {activity === null && activityQuery.error !== null ? (
          <div className="shrink-0 border-b border-border/60">
            <PullRequestActivityUnavailableState
              compact
              error={activityQuery.error}
              term={changeRequestTermKind(sourceControlClients.get(detail.provider).changeRequest)}
              onRetry={activityQuery.refresh}
            />
          </div>
        ) : null}
        <div className="min-h-0 flex-1">
          <Suspense fallback={loading}>
            <PullRequestCodeTab
              layout="window"
              scrollerRef={ignoreScroller}
              environmentId={environmentId}
              threadRef={threadRef}
              reference={reference}
              detail={detail}
              selectedCommitOid={selectedCommitOid}
              onSelectedCommitChange={setSelectedCommitOid}
              onRefresh={refresh}
              backgroundRefreshToken={(turnRefresh ?? 0) + activityRevalidations}
            />
          </Suspense>
        </div>
      </div>
    </PullRequestMarkdownContext>
  );
}
