import { useEffect, useState } from "react";
import { isMaximized } from "@/lib/window";

/**
 * Tracks the maximized state so the shell can drop its rounded corners and the
 * window keeps the frame the window manager gave it.
 */
export function useMaximized(): boolean {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let alive = true;

    const update = () => {
      void isMaximized().then(value => {
        if (alive && typeof value === "boolean") setMaximized(value);
      });
    };

    update();
    window.addEventListener("resize", update);
    return () => {
      alive = false;
      window.removeEventListener("resize", update);
    };
  }, []);

  return maximized;
}
