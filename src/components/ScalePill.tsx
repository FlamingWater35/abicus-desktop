import { formatPercent } from "@/lib/layout";

interface ScalePillProps {
  scale: number;
  onReset(): void;
  onNudge(direction: 1 | -1): void;
}

/**
 * Compact zoom readout. Click resets to 100%, scrolling steps the zoom by 5%.
 */
export function ScalePill({ scale, onReset, onNudge }: ScalePillProps) {
  return (
    <button
      type="button"
      className="scale-pill"
      onClick={onReset}
      onWheel={event => {
        event.preventDefault();
        onNudge(event.deltaY > 0 ? -1 : 1);
      }}
      title="Click to reset to 100% · scroll to step zoom by 5%"
      aria-label={`Zoom ${formatPercent(scale)}, click to reset`}
    >
      {formatPercent(scale)}
    </button>
  );
}
