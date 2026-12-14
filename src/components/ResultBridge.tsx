import { useEffect } from "react";
import { formatResult } from "#/utils/format-result";
import { useCalculator } from "#/state";
import { answerStore } from "@/lib/stores";

/**
 * Bridges the upstream calculator state to the shell.
 *
 * The calculator only exposes its answer through React context, and the shell
 * chrome renders above that provider, so the latest *evaluated* result is
 * mirrored into a tiny external store here. `buffer.isDirty` is false only
 * right after `crunch()`, which is exactly when the answer is meaningful.
 */
export function ResultBridge() {
  const { buffer, memory } = useCalculator();
  const dirty = buffer.isDirty;
  const errored = buffer.isErr;

  useEffect(() => {
    if (dirty || errored) return;
    answerStore.record(buffer.value.trim(), formatResult(memory.ans));
    // `memory.ans` is the changing value; the other reads describe that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memory.ans, dirty, errored]);

  return null;
}
