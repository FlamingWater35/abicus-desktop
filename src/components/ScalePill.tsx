import { formatPercent } from "@/lib/layout";

interface ScalePillProps {
  scale: number;
}

/**
 * Read-only scale readout.
 *
 * The scale is a consequence of the window size — there is no zoom control, so
 * the pill reports the fit and nothing else (no click, no wheel).
 */
export function ScalePill({ scale }: ScalePillProps) {
  return (
    <span className="scale-pill" title="Calculator scale — resize the window to change it">
      {formatPercent(scale)}
    </span>
  );
}
