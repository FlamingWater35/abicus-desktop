/**
 * Selector for the upstream calculator's hidden text input. Everything typed
 * on the keyboard goes through it.
 */
const CALCULATOR_INPUT = ".abi-app input[type='text']";

/**
 * Gives keyboard input back to the calculator. Called after the window is
 * revealed and whenever the window comes back to the foreground, so typing
 * works without clicking the display first.
 */
export function focusCalculatorInput(): boolean {
  const input = document.querySelector<HTMLInputElement>(CALCULATOR_INPUT);
  if (!input) return false;
  input.focus({ preventScroll: true });
  return document.activeElement === input;
}
