/**
 * Shell translations.
 *
 * The upstream calculator is rendered verbatim and stays English; everything
 * the desktop shell draws (header, settings, update flow, toasts) is translated
 * here. `system` resolves from the webview's locale list: Finnish and English
 * are honoured, anything else falls back to English.
 */

export type Language = "en" | "fi";
export type LanguagePreference = "system" | Language;

export type TranslationParams = Record<string, string | number>;

const EN = {
  "settings.title": "Settings",
  "settings.closeAria": "Close settings",
  "settings.closeTitle": "Close",

  "section.window": "Window & behaviour",
  "alwaysOnTop": "Always on top",
  "alwaysOnTopWayland": "Wayland blocks client-side always-on-top; the compositor may ignore this.",
  "opacity.label": "Window opacity",
  "opacity.hint": "Handy when pinned over exercises.",
  "nativeTitlebar.label": "Use native system titlebar",
  "nativeTitlebar.hint": "Let the OS draw borders (GNOME, KDE, Hyprland, Sway).",
  "remember.label": "Remember size & position",
  "remember.switch": "Remember size and position",
  "closeBehavior.label": "Close button",
  "closeBehavior.quit": "Quit the app",
  "closeBehavior.tray": "Minimise to tray",
  "presets.aria": "Window size presets",
  "preset.mini": "Mini",
  "preset.standard": "Standard",
  "preset.large": "Large",

  "section.appearance": "Appearance & shortcuts",
  "theme.label": "Theme",
  "theme.hint": "Abicus itself stays light; this styles the shell.",
  "theme.system": "System",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "language.label": "Language",
  "language.hint": "Follows the system language. Other languages use English.",
  "language.system": "System ({language})",
  "language.english": "English",
  "language.finnish": "Suomi",
  "language.name.en": "English",
  "language.name.fi": "Finnish",
  "shortcut.label": "Summon shortcut",
  "shortcut.hint": "Global; registered by the OS window manager.",
  "shortcut.set": "Set",
  "shortcut.setTitle": "Register the shortcut",
  "shortcut.off": "Off",
  "shortcut.offTitle": "Disable the shortcut",
  "shortcut.browserUnavailable": "Global shortcuts are disabled outside the desktop app.",
  "shortcut.wayland": "Wayland: global shortcuts only work if the compositor implements the XDG GlobalShortcuts portal.",

  "section.linux": "Linux compatibility",
  "safe.label": "Safe rendering mode",
  "safe.hint": "Disables the WebKitGTK DMABUF renderer at next start (NVIDIA + Wayland flicker).",
  "linux.session": "Session {session}",
  "linux.sessionSafe": " · DMABUF renderer disabled",
  "linux.onlyOnLinux": "Only meaningful on Linux (WebKitGTK).",
  "footer.reset": "Reset",
  "footer.resetTitle": "Restore every default",

  "updates.title": "Updates",
  "updates.version": "Version {version}",
  "updates.check": "Check for updates",
  "updates.checking": "Checking for updates…",
  "updates.upToDate": "Version {version} is up to date.",
  "updates.checkAgain": "Check again",
  "updates.unsupported":
    "This build cannot update itself automatically. Download the latest installer or portable package from the GitHub releases page.",
  "updates.available": "Version {version} is available.",
  "updates.updateNow": "Update now",
  "updates.viewRelease": "View latest release",
  "updates.downloading": "Downloading version {version}…",
  "updates.progressAria": "Update download progress",
  "updates.ready": "Version {version} is downloaded. Restart to finish updating?",
  "updates.restartAndUpdate": "Restart & update",
  "updates.later": "Later",
  "updates.installing": "Installing the update and restarting…",
  "updates.tryAgain": "Try again",
  "updates.genericError": "The update could not be completed.",

  "titlebar.tools": "Window tools",
  "titlebar.pinOn": "Always on top — click to disable",
  "titlebar.pinOff": "Keep this window on top",
  "titlebar.copy": "Copy the last result (Ctrl+Shift+C)",
  "titlebar.noResult": "No result to copy yet",
  "titlebar.settings": "Settings",
  "titlebar.settingsUpdate": "Settings — update {version} available",
  "titlebar.settingsAria": "Settings",
  "titlebar.settingsUpdateAria": "Settings, update available",
  "titlebar.minimise": "Minimise",
  "titlebar.close": "Close",
  "titlebar.closeWindow": "Close window",
  "titlebar.scale": "{percent} scale",
  "scalePill.title": "Calculator scale — resize the window to change it",

  "toast.copied": "Copied {text}",
  "toast.clipboardUnavailable": "Clipboard unavailable",
  "toast.safeRenderingRestart": "Safe rendering saved — restart to apply",
  "toast.safeRenderingUpdated": "Safe rendering updated",

  "resize.top": "Resize from top edge",
  "resize.bottom": "Resize from bottom edge",
  "resize.left": "Resize from left edge",
  "resize.right": "Resize from right edge",
  "resize.topLeft": "Resize from top-left corner",
  "resize.topRight": "Resize from top-right corner",
  "resize.bottomLeft": "Resize from bottom-left corner",
  "resize.bottomRight": "Resize from bottom-right corner",
  "resize.window": "Resize window",
} as const;

export type MessageKey = keyof typeof EN;

const FI: Record<MessageKey, string> = {
  "settings.title": "Asetukset",
  "settings.closeAria": "Sulje asetukset",
  "settings.closeTitle": "Sulje",

  "section.window": "Ikkuna ja toiminta",
  "alwaysOnTop": "Aina päällimmäisenä",
  "alwaysOnTopWayland": "Wayland estää sovelluksen aina päällimmäisenä -tilan; ikkunointiohjelma voi jättää asetuksen huomiotta.",
  "opacity.label": "Ikkunan peittävyys",
  "opacity.hint": "Kätevä, kun ikkuna on kiinnitetty tehtävien päälle.",
  "nativeTitlebar.label": "Käytä järjestelmän omaa otsikkopalkkia",
  "nativeTitlebar.hint": "Anna käyttöjärjestelmän piirtää reunat (GNOME, KDE, Hyprland, Sway).",
  "remember.label": "Muista koko ja sijainti",
  "remember.switch": "Muista koko ja sijainti",
  "closeBehavior.label": "Sulje-painike",
  "closeBehavior.quit": "Sulje sovellus",
  "closeBehavior.tray": "Pienennä ilmaisinalueelle",
  "presets.aria": "Ikkunan kokovaihtoehdot",
  "preset.mini": "Mini",
  "preset.standard": "Normaali",
  "preset.large": "Suuri",

  "section.appearance": "Ulkoasu ja pikakuvakkeet",
  "theme.label": "Teema",
  "theme.hint": "Abicus pysyy vaaleana; tämä muuttaa sovelluskehyksen ulkoasua.",
  "theme.system": "Järjestelmä",
  "theme.light": "Vaalea",
  "theme.dark": "Tumma",
  "language.label": "Kieli",
  "language.hint": "Seuraa järjestelmän kieltä. Muut kielet näytetään englanniksi.",
  "language.system": "Järjestelmä ({language})",
  "language.english": "English",
  "language.finnish": "Suomi",
  "language.name.en": "englanti",
  "language.name.fi": "suomi",
  "shortcut.label": "Avaamisen pikakuvake",
  "shortcut.hint": "Globaali; käyttöjärjestelmä rekisteröi sen.",
  "shortcut.set": "Aseta",
  "shortcut.setTitle": "Rekisteröi pikakuvake",
  "shortcut.off": "Pois",
  "shortcut.offTitle": "Poista pikakuvake käytöstä",
  "shortcut.browserUnavailable": "Globaalit pikakuvakkeet eivät ole käytössä selaimessa.",
  "shortcut.wayland": "Wayland: globaalit pikakuvakkeet toimivat vain, jos ikkunointiohjelma toteuttaa XDG GlobalShortcuts -portaalin.",

  "section.linux": "Linux-yhteensopivuus",
  "safe.label": "Turvallinen renderöintitila",
  "safe.hint": "Poistaa WebKitGTK:n DMABUF-renderöinnin käytöstä seuraavalla käynnistyskerralla (NVIDIA + Wayland -välkyntä).",
  "linux.session": "Istunto {session}",
  "linux.sessionSafe": " · DMABUF-renderöinti pois käytöstä",
  "linux.onlyOnLinux": "Merkityksellinen vain Linuxissa (WebKitGTK).",
  "footer.reset": "Palauta",
  "footer.resetTitle": "Palauta kaikki oletusarvot",

  "updates.title": "Päivitykset",
  "updates.version": "Versio {version}",
  "updates.check": "Tarkista päivitykset",
  "updates.checking": "Tarkistetaan päivityksiä…",
  "updates.upToDate": "Versio {version} on ajan tasalla.",
  "updates.checkAgain": "Tarkista uudelleen",
  "updates.unsupported":
    "Tämä versio ei voi päivittää itseään automaattisesti. Lataa uusin asennusohjelma tai siirrettävä paketti GitHubin julkaisusivulta.",
  "updates.available": "Versio {version} on saatavilla.",
  "updates.updateNow": "Päivitä nyt",
  "updates.viewRelease": "Näytä uusin julkaisu",
  "updates.downloading": "Ladataan versiota {version}…",
  "updates.progressAria": "Päivityksen latauksen edistyminen",
  "updates.ready": "Versio {version} on ladattu. Käynnistä uudelleen viimeistelläksesi päivityksen?",
  "updates.restartAndUpdate": "Käynnistä uudelleen ja päivitä",
  "updates.later": "Myöhemmin",
  "updates.installing": "Asennetaan päivitystä ja käynnistetään uudelleen…",
  "updates.tryAgain": "Yritä uudelleen",
  "updates.genericError": "Päivitystä ei voitu viimeistellä.",

  "titlebar.tools": "Ikkunan työkalut",
  "titlebar.pinOn": "Aina päällimmäisenä — poista käytöstä napsauttamalla",
  "titlebar.pinOff": "Pidä tämä ikkuna päällimmäisenä",
  "titlebar.copy": "Kopioi viimeisin tulos (Ctrl+Shift+C)",
  "titlebar.noResult": "Ei vielä kopioitavaa tulosta",
  "titlebar.settings": "Asetukset",
  "titlebar.settingsUpdate": "Asetukset — päivitys {version} saatavilla",
  "titlebar.settingsAria": "Asetukset",
  "titlebar.settingsUpdateAria": "Asetukset, päivitys saatavilla",
  "titlebar.minimise": "Pienennä",
  "titlebar.close": "Sulje",
  "titlebar.closeWindow": "Sulje ikkuna",
  "titlebar.scale": "{percent} skaalaus",
  "scalePill.title": "Laskimen skaalaus — muuta ikkunan kokoa säätääksesi sitä",

  "toast.copied": "Kopioitu {text}",
  "toast.clipboardUnavailable": "Leikepöytä ei ole käytettävissä",
  "toast.safeRenderingRestart": "Turvallinen renderöinti tallennettu — käynnistä uudelleen",
  "toast.safeRenderingUpdated": "Turvallinen renderöinti päivitetty",

  "resize.top": "Muuta kokoa yläreunasta",
  "resize.bottom": "Muuta kokoa alareunasta",
  "resize.left": "Muuta kokoa vasemmasta reunasta",
  "resize.right": "Muuta kokoa oikeasta reunasta",
  "resize.topLeft": "Muuta kokoa vasemmasta yläkulmasta",
  "resize.topRight": "Muuta kokoa oikeasta yläkulmasta",
  "resize.bottomLeft": "Muuta kokoa vasemmasta alakulmasta",
  "resize.bottomRight": "Muuta kokoa oikeasta alakulmasta",
  "resize.window": "Muuta ikkunan kokoa",
};

export type Translator = (key: MessageKey, params?: TranslationParams) => string;

export function translate(language: Language, key: MessageKey, params?: TranslationParams): string {
  const template = language === "fi" ? FI[key] : EN[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : placeholder,
  );
}

export function createTranslator(language: Language): Translator {
  return (key, params) => translate(language, key, params);
}

/**
 * Picks the UI language from BCP 47 locale tags. Only Finnish and English are
 * supported; the first list entry the app understands wins, and any other
 * system language falls back to English. `fi-FI` / `fi_FI` / `fi` all match.
 */
export function detectSystemLanguage(languages: readonly string[]): Language {
  for (const tag of languages) {
    const base = tag.trim().toLowerCase().split(/[-_]/)[0] ?? "";
    if (base === "fi") return "fi";
    if (base === "en") return "en";
  }
  return "en";
}

export function resolveLanguage(preference: LanguagePreference, languages: readonly string[]): Language {
  return preference === "system" ? detectSystemLanguage(languages) : preference;
}
