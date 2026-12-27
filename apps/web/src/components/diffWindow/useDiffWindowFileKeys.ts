import { useStableCallback } from "~/hooks/useStableCallback";
import { isEditableFocused } from "~/lib/editableFocus";
import { isElementOfAnyWindow } from "~/lib/ownerWindow";
import { registerCommands } from "~/shortcuts/dispatcher";

const OVERLAY_SELECTOR =
  '[role="menu"],[role="listbox"],[role="dialog"],[role="alertdialog"],[role="combobox"]';

function fileStep(event: KeyboardEvent): 1 | -1 | null {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return null;
  }
  switch (event.key) {
    case "ArrowDown":
    case "j":
      return 1;
    case "ArrowUp":
    case "k":
      return -1;
    default:
      return null;
  }
}

export function useDiffWindowFileKeys(input: {
  readonly paths: ReadonlyArray<string>;
  readonly selectedPath: string | null;
  readonly onSelectFile: (path: string) => void;
}) {
  const select = useStableCallback((step: 1 | -1) => {
    const index = input.selectedPath === null ? -1 : input.paths.indexOf(input.selectedPath);
    const next = input.paths[index === -1 ? 0 : index + step];
    if (next !== undefined) input.onSelectFile(next);
  });
  return (root: HTMLDivElement | null) => {
    const view = root?.ownerDocument.defaultView;
    if (!root || !view) return;
    return registerCommands(
      {},
      {
        view,
        capture: true,
        when: (event) => {
          if (
            input.paths.length === 0 ||
            fileStep(event) === null ||
            !isElementOfAnyWindow(event.target) ||
            isEditableFocused(event.target)
          )
            return false;
          if (
            event.key.startsWith("Arrow") &&
            (!root.contains(event.target) ||
              event
                .composedPath()
                .some(
                  (node) =>
                    isElementOfAnyWindow(node) &&
                    node.matches(
                      '[role="tree"], [role="treeitem"], [role="group"], [role="radiogroup"]',
                    ),
                ))
          )
            return false;
          const overlay = event.target.closest(OVERLAY_SELECTOR);
          return overlay === null || overlay === root.closest(OVERLAY_SELECTOR);
        },
        onKeyDown: (event) => {
          const step = fileStep(event);
          if (step === null) return false;
          event.preventDefault();
          event.stopPropagation();
          select(step);
          return true;
        },
      },
    );
  };
}
