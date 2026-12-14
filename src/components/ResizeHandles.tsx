import type { ResizeDirection } from "@/lib/window";
import { startResizeDragging } from "@/lib/window";
import { GripIcon } from "./icons";

interface ResizeHandlesProps {
  /** Hidden when the OS draws the title bar and the WM handles hit-testing. */
  visible: boolean;
}

const HANDLES: Array<{ direction: ResizeDirection; className: string; label: string }> = [
  { direction: "North", className: "rh rh--n", label: "Resize from top edge" },
  { direction: "South", className: "rh rh--s", label: "Resize from bottom edge" },
  { direction: "West", className: "rh rh--w", label: "Resize from left edge" },
  { direction: "East", className: "rh rh--e", label: "Resize from right edge" },
  { direction: "NorthWest", className: "rh rh--nw", label: "Resize from top-left corner" },
  { direction: "NorthEast", className: "rh rh--ne", label: "Resize from top-right corner" },
  { direction: "SouthWest", className: "rh rh--sw", label: "Resize from bottom-left corner" },
  { direction: "SouthEast", className: "rh rh--se", label: "Resize from bottom-right corner" },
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
export function ResizeHandles({ visible }: ResizeHandlesProps) {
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
          title={handle.label}
          onPointerDown={begin(handle.direction)}
        />
      ))}

      <div className="rh rh--grip" onPointerDown={begin("SouthEast")} title="Resize window">
        <GripIcon />
      </div>
    </div>
  );
}
