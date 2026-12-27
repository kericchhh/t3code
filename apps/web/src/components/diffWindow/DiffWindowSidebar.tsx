import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { T } from "gt-react";
import { DiffWindowFiles } from "./DiffWindowFiles";

import type { DraftId } from "~/composerDraftStore";

import type { DiffFileTreeEntry } from "../diffs/DiffFileTree";
import ThreadGitActionsControl, {
  GitActionsControl,
  type GitCommitForm,
} from "../GitActionsControl";
import { DiffWindowCommitForm } from "./DiffWindowCommitForm";
import { DiffWindowHistory } from "./DiffWindowHistory";

export interface DiffWindowSidebarProps {
  readonly threadRef: ScopedThreadRef | null;
  readonly draftId: DraftId | undefined;
  readonly projectId: ProjectId | undefined;
  readonly threadFolderName: string;
  readonly gitCwd: string | null;
  readonly gitRepository: { readonly repositoryPath: string; readonly name: string } | null;
  readonly baseRef: string | null;
  readonly uncommitted: boolean;
  readonly selectedCommitSha: string | null;
  readonly onSelectCommit: (sha: string) => void;
  readonly files: ReadonlyArray<DiffFileTreeEntry>;
  readonly filesLabel: string;
  readonly selectedPath: string | null;
  readonly onSelectFile: (path: string) => void;
}

export function DiffWindowSidebar(props: DiffWindowSidebarProps) {
  const { threadRef, gitCwd, gitRepository, files, selectedPath, onSelectFile } = props;
  const renderFileList = (query: string) => {
    if (!props.uncommitted || !threadRef || !gitCwd) return null;
    const gitActionsView = {
      showActions: false,
      showChanges: false,
      commitFormActive: true,
      renderCommitForm: (form: GitCommitForm) => (
        <DiffWindowCommitForm
          form={form}
          query={query}
          diffFiles={files}
          selectedPath={selectedPath}
          onSelectFile={onSelectFile}
        />
      ),
    };
    return gitRepository === null ? (
      <ThreadGitActionsControl
        {...gitActionsView}
        gitCwd={gitCwd}
        name={props.threadFolderName}
        activeThreadRef={threadRef}
        {...(props.draftId === undefined ? {} : { draftId: props.draftId })}
      />
    ) : (
      <GitActionsControl
        {...gitActionsView}
        target={{ key: gitRepository.repositoryPath, cwd: gitCwd, name: gitRepository.name }}
        threadRef={threadRef}
        owner={
          props.draftId === undefined
            ? { threadId: threadRef.threadId }
            : props.projectId === undefined
              ? {}
              : { projectId: props.projectId }
        }
      />
    );
  };
  return (
    <DiffWindowFiles
      files={files}
      filesLabel={props.filesLabel}
      selectedPath={selectedPath}
      onSelectFile={onSelectFile}
      expansionKey={threadRef === null ? undefined : `window:${scopedThreadKey(threadRef)}`}
      renderFileList={renderFileList}
      historyLabel={<T context="the branch's commits">History</T>}
      hideFilesInHistory={props.selectedCommitSha === null}
      history={
        threadRef && gitCwd ? (
          <DiffWindowHistory
            environmentId={threadRef.environmentId}
            cwd={gitCwd}
            baseRef={props.baseRef}
            selectedCommitSha={props.selectedCommitSha}
            onSelectCommit={props.onSelectCommit}
          />
        ) : null
      }
    />
  );
}
