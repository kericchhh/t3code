import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { visibleThreadPullRequests } from "@t3tools/shared/threadPullRequests";
import { T, useGT } from "gt-react";
import { HighlighterIcon, PictureInPicture2Icon, XIcon } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { useComposerDraftStore } from "~/composerDraftStore";
import { isElectron } from "~/env";
import { useWorkspaceMutationId } from "~/hooks/useWorkspaceRevision";
import { cn } from "~/lib/utils";
import {
  selectActiveRightPanelSurface,
  useRightPanelStore,
  withPullRequestUrlHost,
} from "~/rightPanelStore";
import { useQuietThreadShell, useThreadWorkspace } from "~/state/entities";
import type { DiffWindowSource } from "~/threadPopoutStore";
import { COLLAPSED_SIDEBAR_TITLEBAR_INSET_CLASS } from "~/workspaceTitlebar";

import DiffPanel from "../DiffPanel";
import { DiffPanelLoadingState } from "../DiffPanelShell";
import { threadPullRequestPanelTarget } from "../pullRequest/pullRequestDetail.logic";
import { pullRequestPanelReference, pullRequestRefKey } from "../pullRequest/usePullRequestDetail";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import { DiffWindowSidebar } from "./DiffWindowSidebar";

const PullRequestDiffWindowContent = lazy(() =>
  import("./PullRequestDiffWindowContent").then((module) => ({
    default: module.PullRequestDiffWindowContent,
  })),
);

function ThreadDiffWindowContent({ threadRef }: { readonly threadRef: ScopedThreadRef }) {
  const serverThreadRef = useThreadWorkspace(threadRef) === null ? null : threadRef;
  const draftId = useComposerDraftStore((store) => store.getDraftIdByRef(threadRef));
  const workspaceMutationId = useWorkspaceMutationId(serverThreadRef);
  return (
    <DiffPanel
      mode="embedded"
      threadRef={serverThreadRef}
      composerDraftTarget={serverThreadRef ?? draftId ?? threadRef}
      workspaceMutationId={workspaceMutationId}
      visible
      WindowSidebar={DiffWindowSidebar}
    />
  );
}

function useWindowPullRequest(threadRef: ScopedThreadRef, source: DiffWindowSource) {
  const thread = useQuietThreadShell(threadRef);
  const surface = useRightPanelStore((state) =>
    selectActiveRightPanelSurface(state.byThreadKey, threadRef),
  );
  if (source !== "thread") return source;
  const opened = surface?.kind === "pull-request" ? surface : null;
  const target =
    opened ??
    (thread &&
      threadPullRequestPanelTarget({
        projectId: thread.projectId,
        pullRequests: visibleThreadPullRequests(thread.pullRequests ?? []),
        linkedPullRequest: thread.linkedPullRequest,
        branchPullRequest: thread.branchPullRequest,
      }));
  if (!target) return null;
  return {
    environmentId: (opened?.environmentId as EnvironmentId | undefined) ?? threadRef.environmentId,
    reference: pullRequestPanelReference({
      ...withPullRequestUrlHost(target),
      projectId: target.projectId as ProjectId,
    }),
  };
}

export function DiffWindowView({
  threadRef,
  source,
  onSourceChange,
  onOpenInWindow,
  onClose,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly source: DiffWindowSource;
  readonly onSourceChange: (source: DiffWindowSource) => void;
  readonly onOpenInWindow?: (() => void) | undefined;
  readonly onClose?: (() => void) | undefined;
}) {
  const gt = useGT();
  const threadKey = scopedThreadKey(threadRef);
  const pr = useWindowPullRequest(threadRef, source);
  const kind = source === "thread" ? source : source.kind;
  const [highlightWords, setHighlightWords] = useState(true);
  const inNativeWindow = onClose === undefined;

  return (
    <div
      className={cn(
        "flex h-full min-h-0 w-full min-w-0 flex-col",
        !highlightWords && "[--diff-window-emphasis:transparent]",
      )}
    >
      <header
        className={cn(
          "flex shrink-0 items-center gap-2 border-b border-border/60 px-3",
          inNativeWindow && isElectron
            ? cn(
                "drag-region h-[var(--workspace-topbar-height)] wco:pr-(--workspace-native-controls-inset)",
                COLLAPSED_SIDEBAR_TITLEBAR_INSET_CLASS,
              )
            : "h-12",
        )}
      >
        {pr !== null ? (
          <ToggleGroup
            aria-label={gt`Changes to show`}
            variant="segmented"
            value={[kind]}
            onValueChange={(value) => {
              const next = value[0];
              if (next === "thread" || next === "pull-request")
                onSourceChange({ ...pr, kind: next });
            }}
          >
            <Toggle value="thread">
              <T>Thread changes</T>
            </Toggle>
            <Toggle value="pull-request">
              {gt`Pull request #${{ number: pr.reference.number }}`}
            </Toggle>
          </ToggleGroup>
        ) : (
          <span className="truncate text-sm font-medium">
            <T>Thread changes</T>
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Toggle
            variant="ghost"
            size="sm"
            pressed={highlightWords}
            onPressedChange={setHighlightWords}
            aria-label={gt`Highlight changed words`}
            title={gt`Highlight changed words`}
          >
            <HighlighterIcon className="size-3.5" />
            <span className="hidden sm:inline">
              <T>Word highlights</T>
            </span>
          </Toggle>
          {onOpenInWindow ? (
            <SharedTooltipTrigger
              render={
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={gt`Open in its own window`}
                  onClick={onOpenInWindow}
                />
              }
              label={gt`Open in its own window`}
            >
              <PictureInPicture2Icon className="size-3.5" />
            </SharedTooltipTrigger>
          ) : null}
          {onClose ? (
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={gt({ context: "button, closes the dialog" })`Close`}
              onClick={onClose}
            >
              <XIcon className="size-4" />
            </Button>
          ) : null}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {kind === "thread" || !pr ? (
          <ThreadDiffWindowContent key={threadKey} threadRef={threadRef} />
        ) : (
          <Suspense fallback={<DiffPanelLoadingState label={gt`Loading…`} />}>
            <PullRequestDiffWindowContent
              key={JSON.stringify([pr.environmentId, pullRequestRefKey(pr.reference)])}
              threadRef={threadRef}
              environmentId={pr.environmentId}
              reference={pr.reference}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
