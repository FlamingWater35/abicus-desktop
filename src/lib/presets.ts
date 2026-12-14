export interface WindowPreset {
  id: string;
  label: string;
  hint: string;
  width: number;
  height: number;
}

/**
 * Presets are logical pixels of the *inner* window size.
 * "Tall Tape" is wide enough to make the history panel useful in expand mode.
 */
export const WINDOW_PRESETS: readonly WindowPreset[] = [
  { id: "mini", label: "Mini", hint: "300 × 430", width: 300, height: 430 },
  { id: "standard", label: "Standard", hint: "420 × 700", width: 420, height: 700 },
  { id: "large", label: "Large", hint: "640 × 900", width: 640, height: 900 },
  { id: "tape", label: "Tall Tape", hint: "820 × 760", width: 820, height: 760 },
];
