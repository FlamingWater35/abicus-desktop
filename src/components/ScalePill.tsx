import type { Translator } from "@/lib/i18n";
import { formatPercent } from "@/lib/layout";

interface ScalePillProps {
  scale: number;
  t: Translator;
}

/**
 * Read-only scale readout.
 *
 * The scale is a consequence of the window size — there is no zoom control, so
 * the pill reports the fit and nothing else (no click, no wheel).
 */
export function ScalePill({ scale, t }: ScalePillProps) {
  return (
    <span className="scale-pill" title={t("scalePill.title")}>
      {formatPercent(scale)}
    </span>
  );
}
