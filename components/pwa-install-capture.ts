/**
 * Early capture of the browser's install offer, plus the pure rules that decide
 * which install instruction a device gets.
 *
 * Chrome fires `beforeinstallprompt` once per page load, often before React has
 * hydrated. A listener added in a component effect misses it and the install
 * button never appears. The root layout therefore inlines
 * `INSTALL_CAPTURE_SCRIPT`, which keeps the event on `window` and announces it
 * with `INSTALL_READY_EVENT` for the installer component to pick up.
 */

/** Minimal `beforeinstallprompt` event typing (not yet in the DOM lib). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallWindow = Window & {
  __cirixInstallPrompt?: BeforeInstallPromptEvent;
  /** The page the event was captured on: each business has its own app (manifest). */
  __cirixInstallPath?: string;
};

export const INSTALL_READY_EVENT = "cirix-install-ready";

/** Inline script for the document head. Keep it tiny and dependency free. */
export const INSTALL_CAPTURE_SCRIPT =
  `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();` +
  `window.__cirixInstallPrompt=e;window.__cirixInstallPath=location.pathname;window.dispatchEvent(new Event("${INSTALL_READY_EVENT}"))});`;

/** Closing the offer hides it for this long, then it may come back. */
export const DISMISS_FOR_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Whether a stored dismissal still hides the offer. Older versions stored "1"
 * forever; that value reads as a 1970 timestamp and has expired.
 */
export function isDismissalActive(stored: string | null, now: number): boolean {
  if (!stored) return false;
  const at = Number(stored);
  return Number.isFinite(at) && at <= now && now - at < DISMISS_FOR_MS;
}

export type InstallHint = "in-app" | "ios" | "android";

/** Which iOS browser is showing the page: their Share buttons sit in different places. */
export function iosBrowserFor(userAgent: string): "chrome" | "safari" | "other" {
  if (/CriOS/i.test(userAgent)) return "chrome";
  if (/FxiOS|EdgiOS|OPiOS|YaBrowser|DuckDuckGo/i.test(userAgent)) return "other";
  return "safari";
}

const IN_APP_BROWSER = /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Snapchat|; wv\)/i;

/**
 * The instruction shown when the browser offered no install event:
 * in-app browsers (Instagram, Facebook, Android web views) cannot install at all,
 * iOS installs from the Share menu, and Android Chrome from its own menu.
 * Android waits a moment first, since the browser's own offer may still arrive.
 */
export function installHintFor(
  userAgent: string,
  { standalone, waitedForAndroid }: { standalone: boolean; waitedForAndroid: boolean },
): InstallHint | null {
  if (standalone) return null;
  const ios = /ipad|iphone|ipod/i.test(userAgent);
  const android = /android/i.test(userAgent);
  if (!ios && !android) return null;
  if (IN_APP_BROWSER.test(userAgent)) return "in-app";
  if (ios) return "ios";
  return waitedForAndroid ? "android" : null;
}
