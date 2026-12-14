import { useEffect, useRef, useState } from "react";
import { isMaximized } from "@/lib/window";

/**
 * Tracks the maximized state so the shell can drop its rounded corners.
 *
 * Re-checked after a resize *settles* rather than on every resize event: during
 * a drag those fire dozens of times per second and each check is an IPC round
 * trip, which is exactly the kind of work that makes a drag stutter.
 */
export function useMaximized(): boolean {
  const [maximized, setMaximized] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;

    const update = () => {
      void isMaximized().then(value => {
        if (alive && typeof value === "boolean") setMaximized(value);
      });
    };

    const schedule = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(update, 200);
    };

    update();
    window.addEventListener("resize", schedule);
    return () => {
      alive = false;
      window.clearTimeout(timer.current);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return maximized;
}
