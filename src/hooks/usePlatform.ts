import { useEffect, useState } from "react";
import { loadPlatform } from "@/lib/bridge";
import { FALLBACK_PLATFORM } from "@/lib/platform";
import type { PlatformInfo } from "@/lib/platform";

/** Static facts about the host, reported by the Rust backend. */
export function usePlatform(): PlatformInfo {
  const [platform, setPlatform] = useState<PlatformInfo>(FALLBACK_PLATFORM);

  useEffect(() => {
    let alive = true;
    void loadPlatform().then(info => {
      if (alive) setPlatform(info);
    });
    return () => {
      alive = false;
    };
  }, []);

  return platform;
}
