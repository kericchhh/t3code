import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { create } from "zustand";

import { type DiffWindowSource, revealDiffPopout } from "~/threadPopoutStore";

export type { DiffWindowSource } from "~/threadPopoutStore";

export interface DiffWindowTarget {
  readonly threadRef: ScopedThreadRef;
  readonly source: DiffWindowSource;
}

export const useDiffWindowStore = create<{ readonly target: DiffWindowTarget | null }>(() => ({
  target: null,
}));

export function openDiffWindow(threadRef: ScopedThreadRef, source: DiffWindowSource): void {
  if (revealDiffPopout(threadRef, source)) return;
  useDiffWindowStore.setState({ target: { threadRef, source } });
}

export function closeDiffWindow(): void {
  useDiffWindowStore.setState({ target: null });
}
