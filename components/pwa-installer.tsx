"use client";

import { CloseIcon } from "@/components/store/icons";
import { useLocale } from "@/components/locale-provider";
import { pick } from "@/lib/locale";
import {
  INSTALL_READY_EVENT,
  iosInstallGuideFor,
  type IosInstallGuide,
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
 *  - iPhone: iOS never lets a page install itself nor open Safari's own Share
 *    menu, so the button shows one line with an arrow at the Share button.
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
  const [showGuide, setShowGuide] = useState(false);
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

  const installLabel = pick(locale, { es: "Instalar app", en: "Install app" });
  const closeButton = <DismissButton label={pick(locale, { es: "Cerrar", en: "Close" })} onClick={() => setDismissed(true)} />;

  if (installEvent && sameApp) {
    const install = async () => {
      await installEvent.prompt();
      const { outcome } = await installEvent.userChoice;
      // A prompt event can be used only once.
      (window as InstallWindow).__cirixInstallPrompt = undefined;
      setInstallEvent(null);
      if (outcome === "accepted") setInstalled(true);
    };
    return (
      <div className={`${BOTTOM_BAR} flex items-center gap-2`}>
        <InstallButton label={installLabel} onClick={install} />
        {closeButton}
      </div>
    );
  }

  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  const guide = iosInstallGuideFor(navigator.userAgent, { standalone, maxTouchPoints: navigator.maxTouchPoints });
  if (!guide) return null;

  if (showGuide) return <IosHint guide={guide} onClose={() => setDismissed(true)} />;
  return (
    <div className={`${BOTTOM_BAR} flex items-center gap-2`}>
      <InstallButton label={installLabel} onClick={() => setShowGuide(true)} />
      {closeButton}
    </div>
  );
}

const BOTTOM_BAR =
  "fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-50 -translate-x-1/2 print:hidden";

function InstallButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-11 items-center whitespace-nowrap rounded-pill bg-accent-fill px-5 text-label font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-fill focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      {label}
    </button>
  );
}

/** iOS Share icon: a square with an arrow out of its top. */
function ShareGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="mx-0.5 inline h-4 w-4 -translate-y-px align-middle" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4M7 10H5v11h14V10h-2" />
    </svg>
  );
}

/**
 * Takes the install button's place: one line and an arrow at the browser's
 * Share button, below the page in Safari and at the top right in Chrome.
 * Safari 26 keeps Share inside its ··· button, bottom right.
 */
function IosHint({ guide, onClose }: { guide: IosInstallGuide; onClose: () => void }) {
  const locale = useLocale();
  const addToHome = <span className="whitespace-nowrap">{pick(locale, { es: "«Agregar a inicio»", en: "“Add to Home Screen”" })}</span>;
  const text =
    guide === "safari-menu" ? (
      <>
        {pick(locale, { es: "Toca ··· aquí abajo, luego ", en: "Tap ··· below, then " })}
        <ShareGlyph />
        {pick(locale, { es: " Compartir y ", en: " Share and " })}
        {addToHome}
      </>
    ) : (
      <>
        {pick(locale, { es: "Toca ", en: "Tap " })}
        <ShareGlyph />
        {pick(locale, { es: guide === "chrome" ? " aquí arriba y luego " : " aquí abajo y luego ", en: guide === "chrome" ? " above, then " : " below, then " })}
        {addToHome}
      </>
    );
  const top = guide === "chrome";
  // Under (or over) the browser's button: centre for Safari 18, right for the rest.
  const arrowPlace = guide === "safari" ? "left-1/2 -translate-x-1/2" : "right-6";
  return (
    <div
      role="status"
      className={`fixed left-1/2 z-50 flex w-[min(94vw,24rem)] -translate-x-1/2 items-center gap-2 rounded-lg bg-accent-fill py-2.5 pl-4 pr-1.5 text-label font-medium text-on-accent shadow-float print:hidden ${
        top ? "top-[max(1.75rem,calc(env(safe-area-inset-top)+0.75rem))]" : "bottom-[max(1.75rem,calc(env(safe-area-inset-bottom)+0.75rem))]"
      }`}
    >
      <p className="flex-1">{text}</p>
      <button
        type="button"
        aria-label={pick(locale, { es: "Cerrar", en: "Close" })}
        onClick={onClose}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-pill hover:bg-accent-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-accent"
      >
        <CloseIcon className="h-4 w-4" />
      </button>
      <span aria-hidden className={`absolute ${arrowPlace} h-3 w-3 rotate-45 bg-accent-fill ${top ? "-top-1.5" : "-bottom-1.5"}`} />
      <span
        aria-hidden
        className={`absolute ${arrowPlace} animate-bounce text-xl font-bold leading-none text-accent-fill ${top ? "-top-7" : "-bottom-7"}`}
      >
        {top ? "↑" : "↓"}
      </span>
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
