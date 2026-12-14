import { useEffect, useState } from "react";
import type { ThemePreference } from "@/lib/settings";

const QUERY = "(prefers-color-scheme: dark)";

function systemTheme(): "light" | "dark" {
  return typeof window !== "undefined" && window.matchMedia(QUERY).matches ? "dark" : "light";
}

/** Follows the OS preference unless the user pinned a theme. */
export function useResolvedTheme(preference: ThemePreference): "light" | "dark" {
  const [system, setSystem] = useState<"light" | "dark">(systemTheme);

  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const onChange = (event: MediaQueryListEvent) => setSystem(event.matches ? "dark" : "light");
    media.addEventListener("change", onChange);
    setSystem(media.matches ? "dark" : "light");
    return () => media.removeEventListener("change", onChange);
  }, []);

  return preference === "system" ? system : preference;
}
