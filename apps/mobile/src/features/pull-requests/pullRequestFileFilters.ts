import { keepReviewFiles } from "@t3tools/client-runtime/review-selection";
import { isTestChangedFile } from "@t3tools/shared/changedFileKind";
import type { ReviewParsedDiff } from "../review/reviewModel";

export function filterPullRequestTestFiles(
  parsed: ReviewParsedDiff,
  hideTestFiles: boolean,
  includePath?: string,
): ReviewParsedDiff {
  if (!hideTestFiles) return parsed;
  return keepReviewFiles(parsed, (path) => path === includePath || !isTestChangedFile(path));
}

export { filterReviewToFile } from "@t3tools/client-runtime/review-selection";

/** Viewed files among `parsed`, and those the filter hides: every one not kept on screen. */
export function viewedFilePaths(
  parsed: ReviewParsedDiff,
  isViewed: (path: string) => boolean,
  isKept: (path: string) => boolean,
) {
  const viewed =
    parsed.kind === "files" ? parsed.files.map((file) => file.path).filter(isViewed) : [];
  return { viewed, hidden: viewed.filter((path) => !isKept(path)) };
}

export function filterPullRequestViewedFiles(
  parsed: ReviewParsedDiff,
  hiddenPaths: ReadonlySet<string>,
): ReviewParsedDiff {
  return keepReviewFiles(parsed, (path) => !hiddenPaths.has(path));
}

/** Patches to load around `index` (or from the top): the next files the review will show. */
export function shownPatchIndices(
  files: ReadonlyArray<{ readonly path: string }>,
  hideTestFiles: boolean,
  index: number | null,
  count = 3,
): ReadonlyArray<number> {
  const isShown = (position: number) => {
    const file = files[position];
    return file !== undefined && !(hideTestFiles && isTestChangedFile(file.path));
  };
  if (index !== null && !isShown(index)) return [index];
  const shown: number[] = [];
  for (let position = index ?? 0; position < files.length && shown.length < count; position += 1) {
    if (isShown(position)) shown.push(position);
  }
  return shown;
}
