/**
 * Early capture of the browser's install offer, plus the pure rule that decides
 * whether an iPhone gets the Share button.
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
 * Whether the install button opens the iPhone's Share menu, where
 * "Add to Home Screen" lives: iOS never lets a page install itself. Not inside
 * the installed app, nor in in-app browsers (Instagram, Facebook), which cannot
 * add to the home screen. iPads ask for the desktop site, so they read as a Mac
 * with a touch screen.
 */
export function opensShareToInstall(
  userAgent: string,
  { standalone, maxTouchPoints, canShare }: { standalone: boolean; maxTouchPoints: number; canShare: boolean },
): boolean {
  if (standalone || !canShare || IN_APP_BROWSER.test(userAgent)) return false;
  return /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1);
}
