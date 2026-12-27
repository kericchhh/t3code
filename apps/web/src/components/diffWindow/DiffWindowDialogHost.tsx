import { useGT, useMessages } from "gt-react";
import { lazy, Suspense } from "react";

import { popOutDiff } from "~/threadPopoutActions";
import { threadPopoutsSupported } from "~/threadPopoutStore";
import { useQuietThreadShell } from "~/state/entities";

import { DialogWindow } from "../DialogWindow";
import { DiffPanelLoadingState } from "../DiffPanelShell";
import { Dialog, DialogPopup } from "../ui/dialog";
import { SharedTooltipProvider } from "../ui/shared-tooltip";
import {
  closeDiffWindow,
  type DiffWindowTarget,
  openDiffWindow,
  useDiffWindowStore,
} from "./diffWindowStore";

const DiffWindowView = lazy(() =>
  import("./DiffWindowView").then((module) => ({ default: module.DiffWindowView })),
);

function DiffWindowDialog({ target }: { readonly target: DiffWindowTarget }) {
  const gt = useGT();
  const messages = useMessages();
  const { threadRef, source } = target;
  const canOpenInWindow = useQuietThreadShell(threadRef) !== null && threadPopoutsSupported;
  const openInWindow = async () => {
    if (await popOutDiff(threadRef, source, messages)) closeDiffWindow();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeDiffWindow();
      }}
    >
      <DialogPopup
        aria-label={gt`Diff window`}
        className="h-[90dvh] max-w-[92vw] overflow-hidden"
        showCloseButton={false}
      >
        <SharedTooltipProvider>
          <Suspense fallback={<DiffPanelLoadingState label={gt`Loading…`} />}>
            <DiffWindowView
              threadRef={threadRef}
              source={source}
              onSourceChange={(next) => openDiffWindow(threadRef, next)}
              onOpenInWindow={canOpenInWindow ? () => void openInWindow() : undefined}
              onClose={closeDiffWindow}
            />
          </Suspense>
        </SharedTooltipProvider>
      </DialogPopup>
    </Dialog>
  );
}

export function DiffWindowDialogHost() {
  const target = useDiffWindowStore((state) => state.target);
  if (target === null) return null;
  return (
    <DialogWindow onWindowClosed={closeDiffWindow}>
      <DiffWindowDialog target={target} />
    </DialogWindow>
  );
}
