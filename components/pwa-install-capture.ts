/**
 * Early capture of the browser's install offer, plus the pure rule that decides
 * where an iPhone's Share button is.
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

const IN_APP_BROWSER = /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Snapchat|; wv\)/i;

/**
 * Where "Add to Home Screen" is reached on an iPhone, since iOS never lets a page
 * install itself nor open the browser's own Share menu (the one a page opens
 * only shares a link):
 *  - `safari`: Share button in the middle of the bottom bar (iOS 18 and older).
 *  - `safari-menu`: Share inside the ··· button, bottom right (Safari 26 and newer).
 *  - `chrome`: Share button in the address bar, top right.
 * Null inside the installed app, in-app browsers (Instagram, Facebook) and other
 * browsers, which cannot add to the home screen, and off iOS. iPads ask for the
 * desktop site, so they read as a Mac with a touch screen.
 */
export type IosInstallGuide = "safari" | "safari-menu" | "chrome";

export function iosInstallGuideFor(
  userAgent: string,
  { standalone, maxTouchPoints }: { standalone: boolean; maxTouchPoints: number },
): IosInstallGuide | null {
  const ios = /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (standalone || !ios || IN_APP_BROWSER.test(userAgent)) return null;
  if (/CriOS/i.test(userAgent)) return "chrome";
  if (/FxiOS|EdgiOS|OPiOS|YaBrowser|DuckDuckGo|GSA\//i.test(userAgent)) return null;
  const safariVersion = Number(/Version\/(\d+)/.exec(userAgent)?.[1] ?? 0);
  return safariVersion >= 26 ? "safari-menu" : "safari";
}
