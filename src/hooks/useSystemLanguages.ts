import { useEffect, useState } from "react";

function currentLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return ["en"];
  const languages = navigator.languages;
  if (languages && languages.length > 0) return [...languages];
  return navigator.language ? [navigator.language] : ["en"];
}

/**
 * The webview's preferred locale list. WebView2 and WebKitGTK both expose the
 * OS language through `navigator.languages`; listening to `languagechange`
 * picks up a locale change without restarting the app.
 */
export function useSystemLanguages(): readonly string[] {
  const [languages, setLanguages] = useState<readonly string[]>(currentLanguages);

  useEffect(() => {
    const onChange = () => setLanguages(currentLanguages());
    window.addEventListener("languagechange", onChange);
    return () => window.removeEventListener("languagechange", onChange);
  }, []);

  return languages;
}
