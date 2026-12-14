import { TAPE_LIMIT } from "./constants";

/**
 * Two tiny external stores consumed through `useSyncExternalStore`.
 *
 * - `answerStore` mirrors the latest evaluated result so the title bar can copy
 *   it without the user selecting text.
 * - `tapeStore` keeps the result history shown in the optional tape panel.
 *
 * They live outside React because the producer (`<ResultBridge/>`) sits inside
 * the upstream calculator provider and the consumers (title bar, tape) sit
 * above it in the tree.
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
    tapeStore.push(expression, result);
  },
  clear(): void {
    answer = EMPTY_ANSWER;
    for (const listener of answerListeners) listener();
  },
};

export interface TapeEntry {
  id: number;
  expression: string;
  result: string;
  at: number;
}

const TAPE_STORAGE_KEY = "abicus-desktop:tape";

let tape: readonly TapeEntry[] = readTape();
let tapeSequence = tape.reduce((max, entry) => Math.max(max, entry.id), 0);
const tapeListeners = new Set<Listener>();

function readTape(): readonly TapeEntry[] {
  try {
    const raw = window.localStorage.getItem(TAPE_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is TapeEntry =>
          typeof entry === "object" &&
          entry !== null &&
          typeof (entry as TapeEntry).id === "number" &&
          typeof (entry as TapeEntry).result === "string" &&
          typeof (entry as TapeEntry).expression === "string",
      )
      .slice(-TAPE_LIMIT);
  } catch {
    return [];
  }
}

function writeTape(next: readonly TapeEntry[]): void {
  try {
    window.localStorage.setItem(TAPE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* tape is best-effort */
  }
}

function commit(next: readonly TapeEntry[]): void {
  tape = next;
  writeTape(next);
  for (const listener of tapeListeners) listener();
}

export const tapeStore = {
  get(): readonly TapeEntry[] {
    return tape;
  },
  subscribe(listener: Listener): () => void {
    tapeListeners.add(listener);
    return () => {
      tapeListeners.delete(listener);
    };
  },
  push(expression: string, result: string): void {
    const last = tape[tape.length - 1];
    if (last && last.result === result && last.expression === expression) return;
    tapeSequence += 1;
    commit([...tape, { id: tapeSequence, expression, result, at: Date.now() }].slice(-TAPE_LIMIT));
  },
  remove(id: number): void {
    commit(tape.filter(entry => entry.id !== id));
  },
  clear(): void {
    commit([]);
  },
};
