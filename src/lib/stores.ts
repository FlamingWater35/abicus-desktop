/**
 * A tiny external store consumed through `useSyncExternalStore`.
 *
 * - `answerStore` mirrors the latest evaluated result so the title bar can copy
 *   it without the user selecting text.
 *
 * It lives outside React because the producer (`<ResultBridge/>`) sits inside
 * the upstream calculator provider and the consumer (title bar) sits above it in
 * the tree.
 */

export interface AnswerSnapshot {
  expression: string;
  result: string | null;
  at: number;
}

const EMPTY_ANSWER: AnswerSnapshot = { expression: "", result: null, at: 0 };

type Listener = () => void;

let answer: AnswerSnapshot = EMPTY_ANSWER;
const answerListeners = new Set<Listener>();

export const answerStore = {
  get(): AnswerSnapshot {
    return answer;
  },
  subscribe(listener: Listener): () => void {
    answerListeners.add(listener);
    return () => {
      answerListeners.delete(listener);
    };
  },
  record(expression: string, result: string): void {
    if (answer.result === result && answer.expression === expression) return;
    answer = { expression, result, at: Date.now() };
    for (const listener of answerListeners) listener();
  },
  clear(): void {
    answer = EMPTY_ANSWER;
    for (const listener of answerListeners) listener();
  },
};
