import type { ReviewDiffPreviewSource } from "@t3tools/contracts/review";
import { msg, type M } from "gt-i18n";

type ParsedReview =
  | { readonly kind: "empty" | "raw" }
  | {
      readonly kind: "files";
      readonly files: readonly {
        readonly path: string;
        readonly additions: number;
        readonly deletions: number;
      }[];
    };

const COMMIT_SECTION_PREFIX = "commit:";

export function getReviewSectionIdForCommit(sha: string): string {
  return `${COMMIT_SECTION_PREFIX}${sha}`;
}

export function reviewCommitShaOf(sectionId: string | null): string | null {
  return sectionId?.startsWith(COMMIT_SECTION_PREFIX)
    ? sectionId.slice(COMMIT_SECTION_PREFIX.length)
    : null;
}

export function buildReviewCommitSection(input: {
  readonly sha: string;
  readonly subject: string | undefined;
  readonly source: ReviewDiffPreviewSource | undefined;
  readonly isLoading: boolean;
  readonly resolve: M;
}) {
  const { sha, source } = input;
  const resolve = input.resolve;
  const shortSha = sha.slice(0, 7);
  return {
    id: getReviewSectionIdForCommit(sha),
    kind: "commit" as const,
    title: source?.commitSubject || input.subject || resolve(msg`Commit ${{ sha: shortSha }}`),
    subtitle: shortSha,
    diff: source?.diff ?? null,
    isLoading: input.isLoading,
    ...(source ? { source, truncated: source.truncated } : {}),
    ...(source?.files ? { files: source.files } : {}),
  };
}

export function keepReviewFiles<T extends ParsedReview>(
  parsed: T,
  keep: (path: string) => boolean,
): T {
  if (parsed.kind !== "files") return parsed;
  const files = parsed.files.filter((file) => keep(file.path));
  if (files.length === parsed.files.length) return parsed;
  return {
    ...parsed,
    files,
    fileCount: files.length,
    additions: files.reduce((total, file) => total + file.additions, 0),
    deletions: files.reduce((total, file) => total + file.deletions, 0),
  };
}

export function filterReviewToFile<T extends ParsedReview>(parsed: T, path: string | null) {
  return path === null ? parsed : keepReviewFiles(parsed, (candidate) => candidate === path);
}
