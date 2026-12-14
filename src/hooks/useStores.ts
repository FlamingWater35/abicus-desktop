import { useSyncExternalStore } from "react";
import { answerStore, tapeStore } from "@/lib/stores";
import type { AnswerSnapshot, TapeEntry } from "@/lib/stores";

/** Latest evaluated result, mirrored out of the calculator provider. */
export function useAnswer(): AnswerSnapshot {
  return useSyncExternalStore(answerStore.subscribe, answerStore.get, answerStore.get);
}

/** Result history for the optional tape panel. */
export function useTape(): readonly TapeEntry[] {
  return useSyncExternalStore(tapeStore.subscribe, tapeStore.get, tapeStore.get);
}
