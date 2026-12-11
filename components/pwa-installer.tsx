"use client";

import { CloseIcon } from "@/components/store/icons";
import { useLocale } from "@/components/locale-provider";
import { pick } from "@/lib/locale";
import {
  INSTALL_READY_EVENT,
  opensShareToInstall,
  type BeforeInstallPromptEvent,
  type InstallWindow,
} from "@/components/pwa-install-capture";
import { appKeyForPath } from "@/lib/pwa/business-app";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/** The customer's own area, which is what the installed app opens. */
const CUSTOMER_AREA = /^\/(?:es\/|en\/)?me(?:\/|$)/;

const subscribeToNothing = () => () => undefined;

/**
 * Client component that powers the PWA install experience.
 *
 *  - Registers the service worker (`/sw.js`) once the page has loaded.
 *  - Android and computers: the button opens the browser's own install
 *    confirmation, the only step a page cannot skip. The browser's
 *    `beforeinstallprompt` event usually fires before React hydrates, so an
 *    inline script in the root layout captures it early (see
 *    `pwa-install-capture.ts`). No event (already installed, or a browser
 *    that cannot install) means no button: it never shows instructions.
 *  - iPhone: iOS never lets a page install itself, so the button opens the Share
 *    menu, which holds "Add to Home Screen".
 *
 * The offer only shows in the customer's area. Closing it hides it until the
 * page is loaded again. Renders nothing inside the installed app.
 */
export function PwaInstaller() {
  const locale = useLocale();
  const pathname = usePathname();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window === "undefined" ? null : ((window as InstallWindow).__cirixInstallPrompt ?? null),
  );
  // Kept in memory only, so the button is back on the next load.
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);
  // The server cannot know the device, so the first render on the client must match it.
  const hydrated = useSyncExternalStore(subscribeToNothing, () => true, () => false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const register = () =>
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .catch((error) => console.error("Service worker registration failed", error));
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }

    const win = window as InstallWindow;
    const pickUp = () => setInstallEvent(win.__cirixInstallPrompt ?? null);
    // Late events (after hydration) still reach the early listener, which re-announces them.
    window.addEventListener(INSTALL_READY_EVENT, pickUp);
    const onInstalled = () => {
      win.__cirixInstallPrompt = undefined;
      setInstallEvent(null);
      setInstalled(true);
    };
    window.addEventListener("appinstalled", onInstalled);
    pickUp();
    return () => {
      window.removeEventListener(INSTALL_READY_EVENT, pickUp);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!hydrated || installed || dismissed || !CUSTOMER_AREA.test(pathname ?? "")) return null;

  // The event belongs to the app (manifest) of the page it was captured on: a card's
  // business app or the generic Cirix one. Offer it only on a page of that same app.
  const capturedPath = (window as InstallWindow).__cirixInstallPath;
  const sameApp = capturedPath !== undefined && appKeyForPath(capturedPath) === appKeyForPath(pathname ?? "");

  let install: (() => Promise<void>) | null = null;
  if (installEvent && sameApp) {
    install = async () => {
      await installEvent.prompt();
      const { outcome } = await installEvent.userChoice;
      // A prompt event can be used only once.
      (window as InstallWindow).__cirixInstallPrompt = undefined;
      setInstallEvent(null);
      if (outcome === "accepted") setInstalled(true);
    };
  } else {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    const share = opensShareToInstall(navigator.userAgent, {
      standalone,
      maxTouchPoints: navigator.maxTouchPoints,
      canShare: typeof navigator.share === "function",
    });
    if (share) {
      install = async () => {
        try {
          await navigator.share({ title: document.title, url: window.location.href });
        } catch {
          // Closing the Share menu rejects; there is nothing to report.
        }
      };
    }
  }
  if (!install) return null;

  return (
    <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 print:hidden">
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-11 items-center whitespace-nowrap rounded-pill bg-accent-fill px-5 text-label font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-fill focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        {pick(locale, { es: "Instalar app", en: "Install app" })}
      </button>
      <DismissButton label={pick(locale, { es: "Cerrar", en: "Close" })} onClick={() => setDismissed(true)} />
    </div>
  );
}

/** Small round close control that hides the install prompt. */
function DismissButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-accent-fill text-on-accent shadow-float transition-colors hover:bg-accent-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      <CloseIcon className="h-4 w-4" />
    </button>
  );
}
