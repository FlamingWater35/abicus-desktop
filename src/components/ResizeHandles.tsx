import type { ResizeDirection } from "@/lib/window";
import type { MessageKey, Translator } from "@/lib/i18n";
import { startResizeDragging } from "@/lib/window";
import { GripIcon } from "./icons";

interface ResizeHandlesProps {
  /** Hidden when the OS draws the title bar and the WM handles hit-testing. */
  visible: boolean;
  t: Translator;
}

const HANDLES: Array<{ direction: ResizeDirection; className: string; labelKey: MessageKey }> = [
  { direction: "North", className: "rh rh--n", labelKey: "resize.top" },
  { direction: "South", className: "rh rh--s", labelKey: "resize.bottom" },
  { direction: "West", className: "rh rh--w", labelKey: "resize.left" },
  { direction: "East", className: "rh rh--e", labelKey: "resize.right" },
  { direction: "NorthWest", className: "rh rh--nw", labelKey: "resize.topLeft" },
  { direction: "NorthEast", className: "rh rh--ne", labelKey: "resize.topRight" },
  { direction: "SouthWest", className: "rh rh--sw", labelKey: "resize.bottomLeft" },
  { direction: "SouthEast", className: "rh rh--se", labelKey: "resize.bottomRight" },
];

/**
 * Invisible perimeter hit zones for frameless windows.
 *
 * Required on Linux: an undecorated GTK window is not reliably hit-tested at
 * its edges by the window manager, so `startResizeDragging` is triggered from
 * the DOM instead. Windows gets the same code path (it maps to
 * `WM_NCLBUTTONDOWN`), which keeps behaviour identical on both platforms.
 *
 * Edge zones are 6px, corners 12px, and the bottom-right corner carries a
 * visible grip so the affordance is discoverable.
 */
export function ResizeHandles({ visible, t }: ResizeHandlesProps) {
  if (!visible) return null;

  const begin = (direction: ResizeDirection) => (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    void startResizeDragging(direction);
  };

  return (
    <div className="resize-handles" aria-hidden>
      {HANDLES.map(handle => (
        <div
          key={handle.direction}
          className={handle.className}
          title={t(handle.labelKey)}
          onPointerDown={begin(handle.direction)}
        />
      ))}

      <div className="rh rh--grip" onPointerDown={begin("SouthEast")} title={t("resize.window")}>
        <GripIcon />
      </div>
    </div>
  );
}
