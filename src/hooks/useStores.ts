import { useSyncExternalStore } from "react";
import { answerStore } from "@/lib/stores";
import type { AnswerSnapshot } from "@/lib/stores";

/** Latest evaluated result, mirrored out of the calculator provider. */
export function useAnswer(): AnswerSnapshot {
  return useSyncExternalStore(answerStore.subscribe, answerStore.get, answerStore.get);
}
