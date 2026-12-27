import { useAtomValue } from "@effect/atom-react";
import {
  pullRequestReviewKey,
  reviewDraftReplacement,
} from "@t3tools/client-runtime/pull-request-review-drafts";
import { reviewCommits } from "@t3tools/client-runtime/source-control-clients";
import { runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import { isTestChangedFile } from "@t3tools/shared/changedFileKind";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { msg } from "gt-i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { type StackNavigationProp, useNavigation, useRoute } from "nitro-ui-navigation";
import { Platform } from "nitro-ui-core";
import { View } from "nitro-ui-renderer";

import { m as mNow, useLocale, useMessages } from "../../i18n/messages.ts";
import {
  SplitInspector,
  type SplitInspectorConfig,
  useCanUseSplitInspector,
  useOptionalSplitView,
} from "../../navigation/splitView.ts";
import type { DetailRoutes } from "../../routes.ts";
import { pullRequests } from "../../state/forge.ts";
import { usePullRequestReviewDraft } from "../../state/pullRequestReviewDrafts.ts";
import { appAtomRegistry } from "../../state/registry.ts";
import { NavigationBar } from "../../ui/NavigationBar.tsx";
import { preferencesAtom } from "../../state/preferences.ts";
import { useTheme } from "../../ui/theme.ts";
import { alert, chooseOption } from "../../ui/uikit.ts";
import { ListMessage } from "../forge/ForgeUI.tsx";
import { getCachedNativeReviewDiffData } from "../review/nativeReviewDiffAdapter.ts";
import { filterReviewToFile } from "@t3tools/client-runtime/review-selection";
import { type ReviewRenderableFile } from "../review/reviewModel.ts";
import {
  chooseReviewFile,
  ReviewFileStepper,
  useReviewOneFilePreference,
} from "../review/reviewOneFile.tsx";
import { type ReviewDiffHandle, ReviewDiffView } from "../review/ReviewDiffView.tsx";
import {
  pullRequestTarget,
  usePullRequestDiff,
  usePullRequestFilesViewed,
  withoutTestFiles,
} from "./pullRequestDiff.ts";
import { PullRequestFilesScreen } from "./PullRequestFilesScreen.tsx";
import { guideFocusedRows } from "@t3tools/client-runtime/review-guide-tour";
import { annotatePullRequestDiff, reviewPosition } from "./pullRequestDiffComments.ts";
import { usePullRequestPermissions } from "./pullRequestPermissions.ts";

/** Files opened or closed by hand; the rest follow their viewed mark (viewed files start closed). */
type FoldChoices = ReadonlyMap<string, boolean>;

const NO_FILES: ReadonlyArray<ReviewRenderableFile> = [];

/** apps/mobile's PullRequestFile route: the whole diff in the native surface, opened at `path`. */
export function PullRequestDiffScreen() {
  const theme = useTheme();
  const m = useMessages();
  const locale = useLocale();
  const navigation = useNavigation<StackNavigationProp<DetailRoutes>>();
  const params = useRoute().params as DetailRoutes["PullRequestDiff"];
  const { commit } = params;
  const pullRequest = pullRequestTarget(params);
  const detail = AsyncResult.getOrElse(useAtomValue(pullRequests.detail(pullRequest)), () => null);
  const activity = AsyncResult.getOrElse(
    useAtomValue(pullRequests.activity(pullRequest)),
    () => null,
  );
  const permissions = usePullRequestPermissions(params.environmentId, detail);
  const reviewDraft = usePullRequestReviewDraft(params);
  const diff = usePullRequestDiff(params);
  const viewed = usePullRequestFilesViewed(params, commit === undefined ? detail : null);
  const [commitViewed, setCommitViewed] = useState<ReadonlySet<string>>(new Set());
  const [hideTests, setHideTests] = useState(false);
  const defaultWordWrap = useAtomValue(preferencesAtom, (p) => p.codeWordBreak);
  const [wordWrapOverride, setWordWrapOverride] = useState<boolean | null>(null);
  const wordWrap = wordWrapOverride ?? defaultWordWrap;
  const setWordWrap = (update: (current: boolean) => boolean) =>
    setWordWrapOverride((current) => update(current ?? defaultWordWrap));
  const [folds, setFolds] = useState<FoldChoices>(new Map());
  // The head the shown diff was read at; line comments anchor to it, as in apps/mobile.
  const scopeKey = pullRequestReviewKey(params);
  const [diffHead, setDiffHead] = useState({ scopeKey, sha: detail?.headSha ?? null });
  if (diffHead.scopeKey !== scopeKey || (diffHead.sha === null && detail?.headSha))
    setDiffHead({ scopeKey, sha: detail?.headSha ?? null });
  const staleDiff = Boolean(
    commit === undefined && diffHead.sha && detail?.headSha && diffHead.sha !== detail.headSha,
  );
  const { oneFile, toggle: toggleOneFile } = useReviewOneFilePreference();
  const [pickedPath, setPickedPath] = useState<string | null>(null);
  const listed = useMemo(() => withoutTestFiles(diff.parsed, hideTests), [diff.parsed, hideTests]);
  const listedFiles = listed.kind === "files" ? listed.files : NO_FILES;
  const targetPath = pickedPath ?? (params.path || null);
  const target = targetPath ? listedFiles.find((file) => file.path === targetPath) : undefined;
  const needsTargetPage =
    targetPath !== null && target === undefined && !(hideTests && isTestChangedFile(targetPath));
  const seekingTarget = needsTargetPage && diff.nextCursor !== null;
  const onlyFilePath = !oneFile
    ? null
    : (target?.path ?? (seekingTarget ? targetPath : (listedFiles[0]?.path ?? null)));
  const parsed = useMemo(() => filterReviewToFile(listed, onlyFilePath), [listed, onlyFilePath]);
  const baseData = useMemo(
    () => getCachedNativeReviewDiffData({ parsedDiff: parsed, locale, resolve: m }),
    [parsed, locale, m],
  );
  const reviewThreads = activity?.reviewThreads;
  const data = useMemo(
    () =>
      annotatePullRequestDiff(
        baseData,
        staleDiff || commit !== undefined ? [] : (reviewThreads ?? []),
        commit === undefined ? reviewDraft.draft.comments : [],
        diffHead.sha ?? undefined,
        m,
      ),
    [baseData, staleDiff, commit, reviewThreads, reviewDraft.draft.comments, diffHead.sha, m],
  );
  const handle = useRef<ReviewDiffHandle | null>(null);
  const { draftId: replacingDraftId, resetOnReload } = reviewDraftReplacement(
    reviewDraft.draft,
    reviewDraft.ready ? diffHead.sha : null,
    params.replacingDraftId,
  );
  const canCommentOnDiff =
    permissions.canInlineComment &&
    commit === undefined &&
    !staleDiff &&
    !diff.pending &&
    diff.error === null;

  const reload = () => {
    if (resetOnReload) navigation.setParams(resetOnReload);
    // The host keeps each file's revision for a while and would answer a changed file as viewed.
    void runAtomCommand(
      appAtomRegistry,
      pullRequests.invalidate,
      { environmentId: pullRequest.environmentId, input: { reference: pullRequest.input } },
      { reportFailure: false },
    ).finally(() => {
      diff.refresh();
      appAtomRegistry.refresh(pullRequests.activity(pullRequest));
      // Set with the diff refresh, not before it: until then the old rows are still on screen and
      // must stay marked stale so a tap cannot anchor a comment to them under the new head.
      const head = AsyncResult.getOrElse(
        appAtomRegistry.get(pullRequests.detail(pullRequest)),
        () => null,
      )?.headSha;
      setDiffHead({ scopeKey, sha: head ?? null });
    });
  };
  const commentOnLine = (rowId: string) => {
    const row = data.rows.find((entry) => entry.id === rowId);
    const file = data.files.find((entry) => entry.id === row?.fileId);
    if (row === undefined || file === undefined || diffHead.sha === null) return;
    if (staleDiff) {
      alert(
        mNow(msg("The branch changed")),
        mNow(msg("Reload the changes before adding line comments.")),
      );
      return;
    }
    if (!canCommentOnDiff) return;
    const position = reviewPosition(row);
    if (position === null) return;
    const oldPath =
      parsed.kind === "files"
        ? parsed.files.find((entry) => entry.id === file.id)?.previousPath
        : null;
    navigation.push("PullRequestInlineComment", {
      ...params,
      ...(replacingDraftId ? { draftId: replacingDraftId } : {}),
      path: file.path,
      ...(oldPath ? { oldPath } : {}),
      position,
      headSha: diffHead.sha,
      code: row.content ?? "",
    });
  };
  const openComment = (commentId: string) => {
    if (commentId.startsWith("discussion:"))
      navigation.push("PullRequestDiscussion", {
        ...params,
        discussionId: commentId.slice("discussion:".length),
      });
    if (commentId.startsWith("draft:")) {
      const draft = reviewDraft.draft.comments.find(
        (entry) => entry.id === commentId.slice("draft:".length),
      );
      if (draft)
        navigation.push("PullRequestInlineComment", { ...params, ...draft, draftId: draft.id });
    }
  };

  const { loadMore } = diff;
  // The opened file may sit on a later page. With no file shown (every loaded file is a hidden
  // test), the empty state has no scroll to load more from.
  const needsNextPage =
    needsTargetPage ||
    listedFiles.length === 0 ||
    (onlyFilePath !== null && listedFiles.at(-1)?.path === onlyFilePath);
  useEffect(() => {
    if (needsNextPage) loadMore();
  }, [loadMore, needsNextPage]);
  const viewedIds = listedFiles
    .filter((file) =>
      commit === undefined ? viewed.isViewed(file.path) : commitViewed.has(file.path),
    )
    .map((file) => file.id);
  const viewedIdSet = new Set(viewedIds);
  const collapsedIds = data.files
    .filter(
      (file) =>
        folds.get(file.id) ??
        (file.id !== target?.id && file.path !== onlyFilePath && viewedIdSet.has(file.id)),
    )
    .map((file) => file.id);
  const focus = target?.path === params.path ? params.focus : undefined;
  const focusedRowIds = useMemo(
    () => guideFocusedRows(data.rows, target?.id, focus).map((row) => row.id),
    [data.rows, target?.id, focus],
  );
  // Android counts only the rows it draws, iOS every row.
  const focusIndex = (() => {
    const firstFocusedRowId = focusedRowIds[0];
    if (firstFocusedRowId === undefined) return -1;
    if (Platform.OS !== "android")
      return data.rows.findIndex((row) => row.id === firstFocusedRowId);
    const collapsed = new Set(collapsedIds);
    return data.rows
      .filter((row) => row.kind === "file" || !collapsed.has(row.fileId ?? ""))
      .findIndex((row) => row.id === firstFocusedRowId);
  })();
  // Native scrolls to its first row again whenever rows or folds change, so it is dropped once the
  // reader scrolls away from where it was shown, or picks, folds or marks a file.
  const [focusShown, setFocusShown] = useState(false);
  const shownFirstRow = useRef(-1);
  const dropFocusOnScroll = (first: number, last: number) => {
    if (focusShown || focusIndex < 0) return;
    const row = data.rows.findIndex((entry) => entry.id === focusedRowIds[0]);
    if (shownFirstRow.current >= 0) setFocusShown(first !== shownFirstRow.current);
    else if (row >= first && row <= last) shownFirstRow.current = first;
  };

  const loadMoreNearEnd = (fileId: string | null) => {
    const index = listedFiles.findIndex((file) => file.id === fileId);
    if (index >= listedFiles.length - 3) diff.loadMore();
  };
  const canUseInspector = useCanUseSplitInspector();
  const split = useOptionalSplitView();
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const scrollToChangedFile = (fileId: string, single = oneFile) => {
    setSelectedFileId(fileId);
    setFocusShown(true);
    setFolds((current) => new Map(current).set(fileId, false));
    if (single) setPickedPath(listedFiles.find((file) => file.id === fileId)?.path ?? null);
    else handle.current?.scrollToFile(fileId);
  };
  const openFiles = (single = oneFile) => {
    if (canUseInspector && split !== null && listedFiles.length > 0) {
      split.showInspector();
      return;
    }
    chooseReviewFile({
      files: listedFiles,
      viewedIds: viewedIdSet,
      showStatus: single,
      onSelectFile: (file) => scrollToChangedFile(file.id, single),
    });
  };
  const jumpToFile = () => {
    if (canUseInspector && split?.isInspectorVisible && listedFiles.length > 0)
      split.hideInspector();
    else openFiles();
  };
  const toggleOneFileView = () => {
    const visible = listedFiles.find((file) => file.id === selectedFileId);
    if (visible !== undefined) {
      setPickedPath(visible.path);
      setFocusShown(true);
    }
    toggleOneFile();
    if (!oneFile && listedFiles.length > 0) openFiles(true);
  };
  const openCommit = (sha: string | undefined) => {
    if (sha === commit) return;
    const {
      path: _path,
      focus: _focus,
      replacingDraftId: _replacingDraftId,
      commit: _commit,
      ...pullRequestParams
    } = params;
    navigation.replace("PullRequestDiff", {
      ...pullRequestParams,
      ...(sha === undefined ? {} : { commit: sha }),
    });
  };
  const commits = detail === null ? [] : reviewCommits(detail.provider, activity?.commits ?? []);
  const commitsGroup = m(msg({ context: "git commits, diff section menu" })`Commits`);
  const chooseCommit = async () => {
    const index = await chooseOption(commitsGroup, [
      { title: m(msg("All commits")), selected: commit === undefined },
      ...commits.map((entry) => ({
        title: `${entry.oid.slice(0, 7)}  ${entry.messageHeadline}`,
        selected: entry.oid === commit,
      })),
    ]);
    if (index >= 0) openCommit(commits[index - 1]?.oid);
  };
  const inspectorConfig: SplitInspectorConfig | null = !canUseInspector
    ? null
    : {
        active: "files",
        ...(listedFiles.length > 0 ? { revealKey: scopeKey } : {}),
        revision: `${scopeKey}:${hideTests}:${diff.pending}:${diff.nextCursor}:${listedFiles.map((file) => file.id).join(",")}:${viewedIds.join(",")}:${selectedFileId ?? target?.id ?? ""}:${onlyFilePath ?? ""}`,
        panes: [
          {
            key: "files",
            title: m(msg("Files changed")),
            render: () => (
              <PullRequestFilesScreen
                inspector={{
                  params,
                  diff: { ...diff, refresh: reload },
                  commitViewed: commit === undefined ? undefined : commitViewed,
                  selectedPath:
                    onlyFilePath ??
                    listedFiles.find((file) => file.id === selectedFileId)?.path ??
                    target?.path ??
                    null,
                  onSelectPath: (path) => {
                    const file = listedFiles.find((entry) => entry.path === path);
                    if (file) scrollToChangedFile(file.id);
                  },
                  hideTests,
                  onToggleHideTests: () => setHideTests((hide) => !hide),
                }}
              />
            ),
          },
        ],
      };

  const empty =
    data.rows.length === 0
      ? diff.error
        ? {
            icon: "exclamationmark.triangle",
            title: m(msg("Couldn't load changes")),
            detail: diff.error,
          }
        : diff.pending || seekingTarget
          ? { icon: "ellipsis", title: m(msg("Loading changes")), detail: "" }
          : { icon: "doc", title: m(msg("No text changes")), detail: "" }
      : null;
  return (
    <View layout={{ flex: 1 }} style={{ background: theme.codeBackground }}>
      {canUseInspector ? <SplitInspector config={inspectorConfig} /> : null}
      <NavigationBar
        {...(commit !== undefined
          ? { title: { text: m(msg("Commit changes")), subtitle: commit.slice(0, 7) } }
          : staleDiff || replacingDraftId
            ? {
                title: {
                  text: m(msg`#${{ number: params.number }} changes`),
                  subtitle: staleDiff
                    ? m(msg("Branch changed · Reload to comment"))
                    : m(msg("Tap a line to move the draft")),
                },
              }
            : {})}
        actions={{
          items: [
            ...(staleDiff
              ? [{ id: "reload", title: m(msg("Reload changes")), systemImage: "arrow.clockwise" }]
              : []),
            { id: "files", title: m(msg("Jump to file")), systemImage: "list.bullet" },
          ],
          onSelect: (id) => (id === "reload" ? reload() : jumpToFile()),
        }}
        filters={{
          items: [
            {
              id: "one-file",
              title: m(msg("One file at a time")),
              group: m(msg("Files")),
              on: oneFile,
            },
            {
              id: "hide-tests",
              title: m(msg("Hide test files")),
              group: m(msg("Files")),
              on: hideTests,
            },
            {
              id: "word-wrap",
              title: m(msg("Word wrap")),
              group: m(msg({ context: "menu section, display options" })`View`),
              on: wordWrap,
            },
            ...(commits.length
              ? [
                  {
                    id: "commits",
                    title: commitsGroup,
                    group: commitsGroup,
                    on: commit !== undefined,
                  },
                ]
              : []),
          ],
          onSelect: (id) => {
            if (id === "one-file") toggleOneFileView();
            else if (id === "commits") void chooseCommit();
            else if (id === "hide-tests") setHideTests((hide) => !hide);
            else setWordWrap((wrap) => !wrap);
          },
        }}
      />
      {empty === null && onlyFilePath !== null ? (
        <ReviewFileStepper
          files={listedFiles}
          path={onlyFilePath}
          onSelectFile={(file) => scrollToChangedFile(file.id)}
          onOpenFiles={() => openFiles()}
        />
      ) : null}
      {empty ? (
        <ListMessage {...empty} />
      ) : (
        <ReviewDiffView
          data={data}
          contentResetKey={`pr:${params.repository}:${params.number}:${commit ?? "all"}:${hideTests}:${onlyFilePath ?? ""}`}
          belowHeader={onlyFilePath !== null}
          collapsedFileIds={collapsedIds}
          selectedRowIds={focusedRowIds}
          viewedFileIds={viewedIds}
          initialFileId={focusIndex >= 0 ? "" : (target?.id ?? "")}
          initialRowIndex={focusShown ? -1 : focusIndex}
          wordWrap={wordWrap}
          handle={handle}
          onVisibleFileChange={(fileId) => {
            if (fileId !== null) setSelectedFileId(fileId);
            loadMoreNearEnd(fileId);
          }}
          onVisibleRowRange={dropFocusOnScroll}
          onToggleFile={(fileId) => {
            if (focusIndex >= 0) setFocusShown(true);
            setFolds((current) => new Map(current).set(fileId, !collapsedIds.includes(fileId)));
          }}
          {...(commit !== undefined || viewed.supported
            ? {
                onToggleViewedFile: (fileId: string) => {
                  const file = data.files.find((entry) => entry.id === fileId);
                  if (file === undefined) return;
                  if (focusIndex >= 0) setFocusShown(true);
                  // Marking a file viewed closes it, as on the host.
                  setFolds((current) => {
                    const next = new Map(current);
                    next.delete(fileId);
                    return next;
                  });
                  if (commit === undefined) void viewed.toggle(file.path);
                  else
                    setCommitViewed((current) => {
                      const next = new Set(current);
                      if (!next.delete(file.path)) next.add(file.path);
                      return next;
                    });
                },
              }
            : {})}
          onPressLine={commentOnLine}
          onToggleComment={openComment}
          onPullToRefresh={reload}
        />
      )}
    </View>
  );
}
